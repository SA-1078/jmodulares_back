import { Repository, SelectQueryBuilder } from 'typeorm';
import { Product } from './entities/product.entity';

export interface ProductFacets {
  precio: { min: number; max: number };
  colores: Array<{ nombre: string; hex: string }>;
  materiales: string[];
}

/** Agrupa tonos por su primera palabra: "Negro Obsidiana" y "Negro Mate" → "Negro". */
export function groupColors(
  rows: Array<{ nombre: string; hex: string }>,
): ProductFacets['colores'] {
  const groups = new Map<string, { nombre: string; hex: string }>();
  for (const { nombre, hex } of rows) {
    const word = nombre.trim().split(/[\s/,-]+/)[0];
    const key = word.toLowerCase();
    if (word && !groups.has(key)) groups.set(key, { nombre: word, hex });
  }
  return [...groups.values()].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, 'es'),
  );
}

/** Valores que existen en el catálogo, para ofrecer solo filtros con resultados. */
export async function loadProductFacets(
  repository: Repository<Product>,
  categoriaSlug?: string,
): Promise<ProductFacets> {
  const baseQuery = (): SelectQueryBuilder<Product> => {
    const query = repository.createQueryBuilder('product');
    if (categoriaSlug) {
      query.innerJoin(
        'product.categoria',
        'category',
        'category.slug = :categoriaSlug',
        { categoriaSlug },
      );
    }
    return query;
  };
  const price = 'COALESCE(product.precio_oferta, product.precio_base)';

  const range = await baseQuery()
    .select(`MIN(${price})`, 'min')
    .addSelect(`MAX(${price})`, 'max')
    .getRawOne<{ min: string | null; max: string | null }>();
  const colors = await baseQuery()
    .innerJoin('product.variantes', 'variant', 'variant.activo = true')
    .select('variant.color_nombre', 'nombre')
    .addSelect('MIN(variant.color_hex)', 'hex')
    .groupBy('variant.color_nombre')
    .orderBy('variant.color_nombre', 'ASC')
    .getRawMany<{ nombre: string; hex: string }>();
  const materials = await baseQuery()
    .select('product.material', 'material')
    .groupBy('product.material')
    .orderBy('product.material', 'ASC')
    .getRawMany<{ material: string }>();

  return {
    precio: { min: Number(range?.min ?? 0), max: Number(range?.max ?? 0) },
    colores: groupColors(colors),
    materiales: materials.map((m) => m.material).filter(Boolean),
  };
}
