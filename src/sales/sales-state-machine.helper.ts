import { BadRequestException } from '@nestjs/common';

export const ORDER_STATUSES = [
  'PENDIENTE_PAGO',
  'POR_COORDINAR_WHATSAPP',
  'PAGADO',
  'EN_PREPARACION',
  'ENVIADO',
  'ENTREGADO',
  'CANCELADO',
  'REEMBOLSADO',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  'PENDIENTE_PAGO',
  'POR_COORDINAR_WHATSAPP',
];

export const PAID_FLOW_STATUSES: readonly OrderStatus[] = [
  'PAGADO',
  'EN_PREPARACION',
  'ENVIADO',
  'ENTREGADO',
];

export const DELETABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  'PENDIENTE_PAGO',
  'POR_COORDINAR_WHATSAPP',
  'CANCELADO',
];

export const REASON_REQUIRED_STATUSES: readonly OrderStatus[] = [
  'CANCELADO',
  'REEMBOLSADO',
];

export function getAllowedNextStatuses(
  currentStatus: string,
  tipoEntrega?: string,
): OrderStatus[] {
  const isPickup = tipoEntrega === 'RETIRO_LOCAL';

  switch (currentStatus) {
    case 'PENDIENTE_PAGO':
    case 'POR_COORDINAR_WHATSAPP':
      return ['PAGADO', 'CANCELADO'];
    case 'PAGADO':
      return isPickup
        ? ['EN_PREPARACION', 'ENTREGADO', 'REEMBOLSADO']
        : ['EN_PREPARACION', 'REEMBOLSADO'];
    case 'EN_PREPARACION':
      return isPickup
        ? ['ENTREGADO', 'REEMBOLSADO']
        : ['ENVIADO', 'REEMBOLSADO'];
    case 'ENVIADO':
      return ['ENTREGADO', 'REEMBOLSADO'];
    case 'ENTREGADO':
      return ['REEMBOLSADO'];
    case 'CANCELADO':
    case 'REEMBOLSADO':
    default:
      return [];
  }
}

export function assertValidOrderTransition(params: {
  currentStatus: string;
  nextStatus?: string;
  tipoEntrega?: string;
  motivo?: string;
}): void {
  const { currentStatus, nextStatus, tipoEntrega, motivo } = params;
  if (!nextStatus || nextStatus === currentStatus) return;

  const allowed = getAllowedNextStatuses(currentStatus, tipoEntrega);
  if (!allowed.includes(nextStatus as OrderStatus)) {
    const detail =
      allowed.length === 0
        ? `El estado ${currentStatus} es terminal y no admite más cambios.`
        : `Transiciones permitidas desde ${currentStatus}: ${allowed.join(', ')}.`;
    throw new BadRequestException(
      `Transición de estado inválida (${currentStatus} -> ${nextStatus}). ${detail}`,
    );
  }

  if (
    REASON_REQUIRED_STATUSES.includes(nextStatus as OrderStatus) &&
    (!motivo || motivo.trim().length < 3)
  ) {
    throw new BadRequestException(
      `Debes especificar un motivo (mínimo 3 caracteres) para pasar el pedido a ${nextStatus}.`,
    );
  }
}

export function assertDeletableOrderStatus(currentStatus: string): void {
  if (!DELETABLE_ORDER_STATUSES.includes(currentStatus as OrderStatus)) {
    throw new BadRequestException(
      `No se puede eliminar un pedido en estado ${currentStatus}. Solo se permite eliminar pedidos en PENDIENTE_PAGO, POR_COORDINAR_WHATSAPP o CANCELADO.`,
    );
  }
}

export function assertPayableOrderStatus(currentStatus: string): void {
  if (!PAYABLE_ORDER_STATUSES.includes(currentStatus as OrderStatus)) {
    throw new BadRequestException(
      `No se puede generar un enlace de pago para un pedido en estado ${currentStatus}.`,
    );
  }
}

export async function applyOrderStockAdjustment(params: {
  details: Array<{ id_variante?: number | null; cantidad: number }>;
  action: 'restore' | 'reduce';
  restoreFn: (variantId: number, qty: number) => Promise<unknown>;
  reduceFn: (variantId: number, qty: number) => Promise<unknown>;
}): Promise<void> {
  const { details, action, restoreFn, reduceFn } = params;
  for (const detail of details || []) {
    if (!detail.id_variante) continue;
    if (action === 'restore') {
      await restoreFn(detail.id_variante, detail.cantidad);
    } else {
      await reduceFn(detail.id_variante, detail.cantidad);
    }
  }
}
