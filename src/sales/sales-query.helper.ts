import { Repository } from 'typeorm';
import { createPaginationObject, Pagination } from 'nestjs-typeorm-paginate';
import { Sale } from './sale.entity';
import { QueryDto } from '../common/dto/query.dto';

/** Pagina por pedidos: con los detalles unidos, LIMIT contaría sus líneas. */
export async function paginateSales(
  repository: Repository<Sale>,
  queryDto: QueryDto,
): Promise<Pagination<Sale>> {
  const page = queryDto.page || 1;
  const limit = Math.min(queryDto.limit || 20, 100);
  const query = repository
    .createQueryBuilder('sale')
    .leftJoinAndSelect('sale.usuario', 'user')
    .leftJoinAndSelect('sale.detalles', 'details');

  if (queryDto.search) {
    query.where(
      '(sale.codigo_orden ILIKE :search OR sale.cliente_nombre ILIKE :search OR sale.cliente_email ILIKE :search)',
      { search: `%${queryDto.search}%` },
    );
  }

  const [items, totalItems] = await query
    .orderBy('sale.id_venta', 'DESC')
    .take(limit)
    .skip((page - 1) * limit)
    .getManyAndCount();
  return createPaginationObject<Sale>({
    items,
    totalItems,
    currentPage: page,
    limit,
  });
}

export async function sumConfirmedRevenue(
  repository: Repository<Sale>,
): Promise<number> {
  const { sum } = await repository
    .createQueryBuilder('sale')
    .select('SUM(sale.total)', 'sum')
    .where(
      "sale.estado IN ('PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO')",
    )
    .getRawOne();
  return Number(sum) || 0;
}
