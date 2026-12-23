import { randomInt } from 'crypto';
import { ProductVariant } from '../products/entities/product-variant.entity';

export function resolveUnitPrice(
  variant: ProductVariant,
  quantity: number,
): number {
  const tiers = variant.producto?.precios_volumen;
  if (Array.isArray(tiers) && tiers.length > 0) {
    const applicable = tiers
      .filter((t) => quantity >= t.min_cantidad)
      .sort((a, b) => b.min_cantidad - a.min_cantidad);
    if (applicable.length > 0) {
      return Number(applicable[0].precio_unitario);
    }
  }
  return Number(
    variant.precio_variante ??
      variant.producto?.precio_oferta ??
      variant.producto?.precio_base ??
      0,
  );
}

// Sin 0/O ni 1/I/L, para poder dictarlo. Se mantienen 14 caracteres en total
// porque el código también es la referencia que recibe Payphone.
const ORDER_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function generateOrderCode(): string {
  const year = new Date().getFullYear();
  const rand = Array.from(
    { length: 6 },
    () => ORDER_CODE_ALPHABET[randomInt(ORDER_CODE_ALPHABET.length)],
  ).join('');
  return `JM-${year}-${rand}`;
}

export function computeOrderTotals(params: {
  subtotal: number;
  descuento: number;
  costoEnvio: number;
  ivaPorcentaje: number;
}): {
  subtotal: number;
  descuento: number;
  costo_envio: number;
  impuesto_iva: number;
  total: number;
} {
  const subtotal = Number(params.subtotal.toFixed(2));
  const descuento = Number(Math.min(params.descuento, subtotal).toFixed(2));
  const taxableBase = Math.max(subtotal - descuento, 0);
  const impuesto_iva = Number(
    ((taxableBase * params.ivaPorcentaje) / 100).toFixed(2),
  );
  const costo_envio = Number(params.costoEnvio.toFixed(2));
  const total = Number((taxableBase + impuesto_iva + costo_envio).toFixed(2));
  return { subtotal, descuento, costo_envio, impuesto_iva, total };
}
