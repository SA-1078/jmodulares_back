import { DataSource, EntityManager } from 'typeorm';
import { Sale } from './sale.entity';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { runInBackground } from '../common/utils/background.util';
import { releaseCouponUsage } from '../coupons/coupon-usage.helper';
import { InventoryService } from '../inventory/inventory.service';
import { SystemLogsService } from '../system-logs/system-logs.service';
import {
  applyOrderStockAdjustment,
  assertDeletableOrderStatus,
  assertValidOrderTransition,
  OrderStatus,
  PAID_FLOW_STATUSES,
} from './sales-state-machine.helper';

export interface SaleLifecycleDeps {
  dataSource: DataSource;
  inventoryService: InventoryService;
  systemLogsService: SystemLogsService;
}

function makeStockCallbacks(
  manager: EntityManager,
  inventoryService: InventoryService,
) {
  return {
    restoreFn: (variantId: number, qty: number) =>
      inventoryService.restoreStockWithManager(manager, variantId, qty),
    reduceFn: (variantId: number, qty: number) =>
      inventoryService.reduceStockWithManager(manager, variantId, qty),
  };
}

/** Bloquea el pedido para que dos cambios simultáneos no muevan el stock dos veces. */
async function findOrderForUpdate(
  manager: EntityManager,
  id: number,
): Promise<Sale | null> {
  // PostgreSQL no admite FOR UPDATE con LEFT JOIN: se bloquea y luego se carga
  const locked = await manager.findOne(Sale, {
    where: { id_venta: id },
    lock: { mode: 'pessimistic_write' },
  });
  if (!locked) return null;
  return manager.findOne(Sale, {
    where: { id_venta: id },
    relations: ['detalles'],
  });
}

export async function updateOrderWithStateMachine(
  deps: SaleLifecycleDeps,
  id: number,
  dto: UpdateSaleDto,
  actorUserId?: number | null,
): Promise<Sale | null> {
  const queryRunner = deps.dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const sale = await findOrderForUpdate(queryRunner.manager, id);
    if (!sale) {
      await queryRunner.rollbackTransaction();
      return null;
    }

    const previousStatus = sale.estado;
    assertValidOrderTransition({
      currentStatus: previousStatus,
      nextStatus: dto.estado,
      tipoEntrega: sale.tipo_entrega,
      motivo: dto.motivo_cambio,
    });

    const callbacks = makeStockCallbacks(
      queryRunner.manager,
      deps.inventoryService,
    );
    let stockRestored = false;
    const shouldRestore =
      sale.stock_descontado &&
      (dto.estado === 'CANCELADO' ||
        (dto.estado === 'REEMBOLSADO' && dto.restaurar_stock === true));

    if (shouldRestore) {
      await applyOrderStockAdjustment({
        details: sale.detalles,
        action: 'restore',
        ...callbacks,
      });
      sale.stock_descontado = false;
      stockRestored = true;
    } else if (
      dto.estado &&
      PAID_FLOW_STATUSES.includes(dto.estado as OrderStatus) &&
      !sale.stock_descontado
    ) {
      await applyOrderStockAdjustment({
        details: sale.detalles,
        action: 'reduce',
        ...callbacks,
      });
      sale.stock_descontado = true;
    }

    if (dto.estado === 'CANCELADO' && previousStatus !== 'CANCELADO') {
      await releaseCouponUsage(queryRunner.manager, sale.codigo_cupon);
    }

    if (dto.estado !== undefined) sale.estado = dto.estado;
    if (dto.notas_pedido !== undefined) sale.notas_pedido = dto.notas_pedido;
    if (dto.payphone_transaction_id !== undefined) {
      sale.payphone_transaction_id = dto.payphone_transaction_id;
    }
    if (dto.payphone_payment_url !== undefined) {
      sale.payphone_payment_url = dto.payphone_payment_url;
    }

    const saved = await queryRunner.manager.save(Sale, sale);
    await queryRunner.commitTransaction();

    if (dto.estado && dto.estado !== previousStatus) {
      runInBackground(
        'Registro de cambio de estado',
        deps.systemLogsService.create({
          usuario_id: actorUserId ?? null,
          accion: 'ORDER_STATUS_CHANGED',
          detalles: {
            id_venta: saved.id_venta,
            codigo_orden: saved.codigo_orden,
            estado_anterior: previousStatus,
            estado_nuevo: saved.estado,
            motivo: dto.motivo_cambio?.trim() || null,
            stock_restaurado: stockRestored,
          },
        }),
      );
    }

    return saved;
  } catch (err) {
    await queryRunner.rollbackTransaction();
    throw err;
  } finally {
    await queryRunner.release();
  }
}

export async function removeOrderSafely(
  deps: SaleLifecycleDeps,
  id: number,
  actorUserId?: number | null,
): Promise<Sale | null> {
  const queryRunner = deps.dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const sale = await findOrderForUpdate(queryRunner.manager, id);
    if (!sale) {
      await queryRunner.rollbackTransaction();
      return null;
    }

    assertDeletableOrderStatus(sale.estado);

    let stockRestored = false;
    if (sale.stock_descontado) {
      const callbacks = makeStockCallbacks(
        queryRunner.manager,
        deps.inventoryService,
      );
      await applyOrderStockAdjustment({
        details: sale.detalles,
        action: 'restore',
        ...callbacks,
      });
      stockRestored = true;
    }

    // Si ya estaba cancelado, el uso del cupón se devolvió entonces
    if (sale.estado !== 'CANCELADO') {
      await releaseCouponUsage(queryRunner.manager, sale.codigo_cupon);
    }

    const removed = await queryRunner.manager.remove(Sale, sale);
    await queryRunner.commitTransaction();

    runInBackground(
      'Registro de pedido eliminado',
      deps.systemLogsService.create({
        usuario_id: actorUserId ?? null,
        accion: 'ORDER_DELETED',
        detalles: {
          id_venta: id,
          codigo_orden: sale.codigo_orden,
          estado: sale.estado,
          stock_restaurado: stockRestored,
        },
      }),
    );

    return removed;
  } catch (err) {
    await queryRunner.rollbackTransaction();
    throw err;
  } finally {
    await queryRunner.release();
  }
}
