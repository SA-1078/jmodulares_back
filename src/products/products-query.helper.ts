import { SelectQueryBuilder } from 'typeorm';
import { Product } from './entities/product.entity';
import { QueryProductsDto } from './dto/query-products.dto';

export function applyProductFilters(
  query: SelectQueryBuilder<Product>,
  queryDto: QueryProductsDto,
): SelectQueryBuilder<Product> {
  if (queryDto.search) {
    query.andWhere(
      '(product.nombre ILIKE :search OR product.descripcion ILIKE :search OR product.material ILIKE :search OR variant.sku ILIKE :search OR variant.color_nombre ILIKE :search)',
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

  if (queryDto.color) {
    query.andWhere('variant.color_nombre ILIKE :color', {
      color: `%${queryDto.color}%`,
    });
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

  if (queryDto.soloDisponibles === 'true') {
    query.andWhere('variant.stock_actual > 0 AND variant.activo = true');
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
      query
        .orderBy('product.es_destacado', 'DESC')
        .addOrderBy('product.id_producto', 'DESC');
      break;
  }

  return query;
}
