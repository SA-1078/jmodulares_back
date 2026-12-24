import { Repository } from 'typeorm';
import { createPaginationObject, Pagination } from 'nestjs-typeorm-paginate';
import { Sale } from './sale.entity';
import { QuerySalesDto } from './dto/query-sales.dto';
import { ecuadorDayEnd, ecuadorDayStart } from '../common/utils/date.util';

/** Pagina por pedidos: con los detalles unidos, LIMIT contaría sus líneas. */
export async function paginateSales(
  repository: Repository<Sale>,
  queryDto: QuerySalesDto,
): Promise<Pagination<Sale>> {
  const page = queryDto.page || 1;
  const limit = Math.min(queryDto.limit || 20, 100);
  const query = repository
    .createQueryBuilder('sale')
    .leftJoinAndSelect('sale.usuario', 'user')
    .leftJoinAndSelect('sale.detalles', 'details');

  if (queryDto.search) {
    query.andWhere(
      '(sale.codigo_orden ILIKE :search OR sale.cliente_nombre ILIKE :search OR sale.cliente_email ILIKE :search)',
      { search: `%${queryDto.search}%` },
    );
  }

  if (queryDto.estado) {
    query.andWhere('sale.estado = :estado', { estado: queryDto.estado });
  }
  if (queryDto.from) {
    query.andWhere('sale.fecha_venta >= :start', {
      start: ecuadorDayStart(queryDto.from),
    });
  }
  if (queryDto.to) {
    query.andWhere('sale.fecha_venta <= :end', {
      end: ecuadorDayEnd(queryDto.to),
    });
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
