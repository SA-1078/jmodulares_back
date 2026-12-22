import { Logger } from '@nestjs/common';
import { Repository } from 'typeorm';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { Sale } from './sale.entity';

const ONLINE_PAYMENT_METHODS = ['PAYPHONE', 'PAYPAL'];
const BATCH_SIZE = 50;

export const EXPIRATION_CHECK_INTERVAL_MS = 5 * 60 * 1000;

function readHours(name: string, fallback: number): number {
  const hours = Number(process.env[name] || fallback);
  return Number.isFinite(hours) && hours >= 0 ? Math.floor(hours) : fallback;
}

/**
 * Pedidos sin pagar cuyo plazo venció y aún retienen stock.
 * Un plazo de 0 horas desactiva el vencimiento para ese grupo.
 */
async function findExpiredOrderIds(
  saleRepository: Repository<Sale>,
): Promise<number[]> {
  // 48 h por defecto: más que las 24 h de vigencia de un enlace de Payphone
  const onlineHours = readHours('PENDING_ORDER_TTL_HOURS', 48);
  // Transferencia y efectivo: el cliente pudo pagar sin que se haya registrado
  const manualHours = readHours('PENDING_MANUAL_ORDER_TTL_HOURS', 0);

  const rows = await saleRepository
    .createQueryBuilder('sale')
    .select('sale.id_venta', 'id_venta')
    .where("sale.estado = 'PENDIENTE_PAGO' AND sale.stock_descontado = true")
    .andWhere(
      `CASE WHEN sale.metodo_pago IN (:...onlineMethods)
        THEN :onlineHours::int > 0 AND sale.fecha_actualizacion < LOCALTIMESTAMP - :onlineHours::int * INTERVAL '1 hour'
        ELSE :manualHours::int > 0 AND sale.fecha_actualizacion < LOCALTIMESTAMP - :manualHours::int * INTERVAL '1 hour'
      END`,
      { onlineMethods: ONLINE_PAYMENT_METHODS, onlineHours, manualHours },
    )
    .orderBy('sale.id_venta', 'ASC')
    .limit(BATCH_SIZE)
    .getRawMany<{ id_venta: number }>();
  return rows.map((row) => Number(row.id_venta));
}

export async function cancelExpiredOrders(
  saleRepository: Repository<Sale>,
  logger: Logger,
  update: (id: number, dto: UpdateSaleDto) => Promise<unknown>,
): Promise<void> {
  try {
    for (const id of await findExpiredOrderIds(saleRepository)) {
      // Si se pagó entretanto, la máquina de estados rechaza la cancelación
      await update(id, {
        estado: 'CANCELADO',
        motivo_cambio: 'Pedido vencido por falta de pago',
      }).catch((err) =>
        logger.warn(`No se canceló el pedido #${id}: ${err.message}`),
      );
    }
  } catch (err) {
    logger.error('Error releasing expired orders', err.stack);
  }
}
