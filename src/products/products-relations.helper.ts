import { In, Repository } from 'typeorm';
import { Product } from './entities/product.entity';

/**
 * Completa variantes e imágenes de una página ya cortada. Unirlas en la consulta
 * paginada haría que el límite contase filas (variantes × imágenes), no productos.
 */
export async function attachProductRelations(
  repository: Repository<Product>,
  products: Product[],
): Promise<void> {
  if (products.length === 0) return;
  const loaded = await repository.find({
    where: { id_producto: In(products.map((p) => p.id_producto)) },
    relations: ['variantes', 'imagenes'],
    order: { variantes: { id_variante: 'ASC' }, imagenes: { orden: 'ASC' } },
    withDeleted: true,
  });
  const byId = new Map(loaded.map((p) => [p.id_producto, p]));
  for (const product of products) {
    const match = byId.get(product.id_producto);
    product.variantes = match?.variantes ?? [];
    product.imagenes = match?.imagenes ?? [];
  }
}
