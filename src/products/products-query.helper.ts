import { SelectQueryBuilder } from 'typeorm';
import { Product } from './entities/product.entity';
import { QueryProductsDto } from './dto/query-products.dto';

const VARIANT_OF_PRODUCT =
  'SELECT 1 FROM variantes_producto pv WHERE pv.id_producto = product.id_producto';

export function applyProductFilters(
  query: SelectQueryBuilder<Product>,
  queryDto: QueryProductsDto,
): SelectQueryBuilder<Product> {
  if (queryDto.ids) {
    query.andWhere('product.id_producto IN (:...ids)', {
      ids: queryDto.ids.split(',').map(Number),
    });
  }

  if (queryDto.search) {
    query.andWhere(
      '(product.nombre ILIKE :search OR product.descripcion ILIKE :search OR product.material ILIKE :search OR ' +
        `EXISTS (${VARIANT_OF_PRODUCT} AND (pv.sku ILIKE :search OR pv.color_nombre ILIKE :search)))`,
      { search: `%${queryDto.search}%` },
    );
  }

  if (queryDto.categoriaSlug) {
    query.andWhere('category.slug = :categoriaSlug', {
      categoriaSlug: queryDto.categoriaSlug,
    });
  }

  if (queryDto.id_categoria) {
    query.andWhere('product.id_categoria = :id_categoria', {
      id_categoria: queryDto.id_categoria,
    });
  }

  // Una misma variante debe cumplir color y disponibilidad a la vez
  const onlyAvailable = queryDto.soloDisponibles === 'true';
  if (queryDto.color || onlyAvailable) {
    const color = queryDto.color ? ' AND pv.color_nombre ILIKE :color' : '';
    const stock = onlyAvailable ? ' AND pv.stock_actual > 0' : '';
    query.andWhere(
      `EXISTS (${VARIANT_OF_PRODUCT} AND pv.activo = true${color}${stock})`,
      queryDto.color ? { color: `%${queryDto.color}%` } : {},
    );
  }

  if (queryDto.material) {
    query.andWhere('product.material ILIKE :material', {
      material: `%${queryDto.material}%`,
    });
  }

  if (queryDto.minPrecio !== undefined) {
    query.andWhere(
      'COALESCE(product.precio_oferta, product.precio_base) >= :minPrecio',
      { minPrecio: queryDto.minPrecio },
    );
  }

  if (queryDto.maxPrecio !== undefined) {
    query.andWhere(
      'COALESCE(product.precio_oferta, product.precio_base) <= :maxPrecio',
      { maxPrecio: queryDto.maxPrecio },
    );
  }

  if (queryDto.destacados === 'true') {
    query.andWhere('product.es_destacado = true');
  }

  if (queryDto.enOferta === 'true') {
    query.andWhere(
      'product.precio_oferta IS NOT NULL AND product.precio_oferta < product.precio_base',
    );
  }

  if (queryDto.withDeleted === 'true') {
    query.withDeleted();
  }

  switch (queryDto.sort) {
    case 'precio_asc':
      query.orderBy(
        'COALESCE(product.precio_oferta, product.precio_base)',
        'ASC',
      );
      break;
    case 'precio_desc':
      query.orderBy(
        'COALESCE(product.precio_oferta, product.precio_base)',
        'DESC',
      );
      break;
    case 'nombre_asc':
      query.orderBy('product.nombre', 'ASC');
      break;
    default:
      query.orderBy('product.es_destacado', 'DESC');
      break;
  }

  // Desempate: sin él, dos páginas podrían repetir u omitir productos
  return query.addOrderBy('product.id_producto', 'DESC');
}
