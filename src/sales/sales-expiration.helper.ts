import { Logger } from '@nestjs/common';
import { Repository } from 'typeorm';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { Sale } from './sale.entity';

const ONLINE_PAYMENT_METHODS = ['PAYPHONE', 'PAYPAL'];
const BATCH_SIZE = 50;

export const EXPIRATION_CHECK_INTERVAL_MS = 5 * 60 * 1000;

const HOUR_MS = 60 * 60 * 1000;

function readHours(name: string, fallback: number): number {
  const hours = Number(process.env[name] || fallback);
  return Number.isFinite(hours) && hours >= 0 ? Math.floor(hours) : fallback;
}

/** Plazos de pago en horas; 0 significa que el pedido no vence. */
function getPaymentHours() {
  return {
    // 48 h por defecto: más que las 24 h de vigencia de un enlace de Payphone
    onlineHours: readHours('PENDING_ORDER_TTL_HOURS', 48),
    // Transferencia y efectivo: margen para que el personal registre el pago
    manualHours: readHours('PENDING_MANUAL_ORDER_TTL_HOURS', 72),
  };
}

/** Añade hasta cuándo se reserva el stock, o null si el pedido no vence. */
export function withPaymentDeadline(
  sale: Sale,
): Sale & { vence_en: Date | null } {
  const { onlineHours, manualHours } = getPaymentHours();
  const hours = ONLINE_PAYMENT_METHODS.includes(sale.metodo_pago)
    ? onlineHours
    : manualHours;
  const canExpire =
    sale.estado === 'PENDIENTE_PAGO' && sale.stock_descontado && hours > 0;
  const vence_en =
    canExpire && sale.fecha_actualizacion
      ? new Date(new Date(sale.fecha_actualizacion).getTime() + hours * HOUR_MS)
      : null;
  return { ...sale, vence_en };
}

/**
 * Pedidos sin pagar cuyo plazo venció y aún retienen stock.
 * Un plazo de 0 horas desactiva el vencimiento para ese grupo.
 */
async function findExpiredOrderIds(
  saleRepository: Repository<Sale>,
): Promise<number[]> {
  const { onlineHours, manualHours } = getPaymentHours();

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
