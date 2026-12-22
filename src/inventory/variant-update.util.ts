interface StockFields {
  stock_actual?: number;
  stock_anterior?: number;
}

/**
 * Prepara la actualización de una variante. Si se envía `stock_anterior` (el
 * stock que veía quien edita), se aplica solo la diferencia, para no borrar las
 * ventas ocurridas mientras editaba.
 */
export function buildVariantUpdate<T extends StockFields>(dto: T) {
  const { stock_anterior, stock_actual, ...fields } = dto;
  if (stock_actual === undefined) return fields;
  if (stock_anterior === undefined) return { ...fields, stock_actual };
  const delta = Math.trunc(Number(stock_actual) - Number(stock_anterior));
  if (delta === 0) return fields;
  return {
    ...fields,
    stock_actual: () => `GREATEST(stock_actual + (${delta}), 0)`,
  };
}
