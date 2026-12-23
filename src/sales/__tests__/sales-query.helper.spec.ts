import { paginateSales } from '../sales-query.helper';

describe('paginateSales', () => {
  it('cuenta pedidos y no sus líneas de detalle', async () => {
    const query: any = {};
    for (const m of ['leftJoinAndSelect', 'where', 'orderBy', 'take', 'skip']) {
      query[m] = jest.fn(() => query);
    }
    query.getManyAndCount = jest
      .fn()
      .mockResolvedValue([[{ id_venta: 3 }], 21]);

    const result = await paginateSales(
      { createQueryBuilder: () => query } as any,
      { page: 2, limit: 20 },
    );

    expect(query.take).toHaveBeenCalledWith(20);
    expect(query.skip).toHaveBeenCalledWith(20);
    expect(result.items).toHaveLength(1);
    expect(result.meta).toMatchObject({ totalItems: 21, totalPages: 2 });
  });
});
