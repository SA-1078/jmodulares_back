import { applyProductFilters } from '../products-query.helper';

function buildQuery() {
  const query: any = {};
  for (const method of ['andWhere', 'orderBy', 'addOrderBy', 'withDeleted']) {
    query[method] = jest.fn(() => query);
  }
  return query;
}

describe('applyProductFilters', () => {
  it('filtra por variantes sin unirlas, para no recortar las del producto', () => {
    const query = buildQuery();
    applyProductFilters(query, { color: 'negro', soloDisponibles: 'true' });

    expect(query.andWhere).toHaveBeenCalledTimes(1);
    const [sql, params] = query.andWhere.mock.calls[0];
    expect(sql).toMatch(/^EXISTS \(SELECT 1 FROM variantes_producto/);
    expect(sql).toContain('color_nombre ILIKE :color');
    expect(sql).toContain('stock_actual > 0');
    expect(params).toEqual({ color: '%negro%' });
  });

  it('busca solo los productos pedidos por id', () => {
    const query = buildQuery();
    applyProductFilters(query, { ids: '3,12' } as any);
    expect(query.andWhere).toHaveBeenCalledWith(
      'product.id_producto IN (:...ids)',
      { ids: [3, 12] },
    );
  });

  it('desempata por id para que las páginas no repitan productos', () => {
    const query = buildQuery();
    applyProductFilters(query, { sort: 'precio_asc' });
    expect(query.addOrderBy).toHaveBeenCalledWith(
      'product.id_producto',
      'DESC',
    );
  });
});
