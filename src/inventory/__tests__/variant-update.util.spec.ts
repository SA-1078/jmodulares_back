import { buildVariantUpdate } from '../variant-update.util';

describe('buildVariantUpdate', () => {
  it('no toca el stock si no se envía o no cambió', () => {
    expect(buildVariantUpdate({ activo: true })).toEqual({ activo: true });
    expect(buildVariantUpdate({ stock_actual: 5, stock_anterior: 5 })).toEqual(
      {},
    );
  });

  it('aplica solo la diferencia si se conoce el stock anterior', () => {
    const changes = buildVariantUpdate({ stock_actual: 8, stock_anterior: 10 });
    const expression = (changes as { stock_actual: () => string }).stock_actual;
    expect(expression()).toBe('GREATEST(stock_actual + (-2), 0)');
  });

  it('fija el valor si no se conoce el stock anterior', () => {
    expect(buildVariantUpdate({ stock_actual: 8 })).toEqual({
      stock_actual: 8,
    });
  });
});
