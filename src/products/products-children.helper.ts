import { EntityManager, In, Not } from 'typeorm';
import { ProductVariant } from './entities/product-variant.entity';
import { ProductImage } from './entities/product-image.entity';
import { UpdateProductDto } from './dto/update-product.dto';
import { buildVariantUpdate } from '../inventory/variant-update.util';

/** Sustituye variantes e imágenes por las recibidas; las omitidas se borran. */
export async function syncProductChildren(
  manager: EntityManager,
  id: number,
  { variantes, imagenes }: Pick<UpdateProductDto, 'variantes' | 'imagenes'>,
): Promise<void> {
  const variantRepository = manager.getRepository(ProductVariant);
  const imageRepository = manager.getRepository(ProductImage);

  if (variantes) {
    const keptIds = variantes
      .map((v) => v.id_variante)
      .filter((vid): vid is number => typeof vid === 'number');

    if (keptIds.length > 0) {
      await variantRepository.delete({
        id_producto: id,
        id_variante: Not(In(keptIds)),
      });
    } else {
      await variantRepository.delete({ id_producto: id });
    }

    for (const v of variantes) {
      if (v.id_variante) {
        await variantRepository.update(
          { id_variante: v.id_variante, id_producto: id },
          buildVariantUpdate(v),
        );
      } else {
        await variantRepository.save(
          variantRepository.create({ ...v, id_producto: id }),
        );
      }
    }
  }

  if (imagenes) {
    await imageRepository.delete({ id_producto: id });
    if (imagenes.length > 0) {
      await imageRepository.save(
        imagenes.map((img, idx) =>
          imageRepository.create({
            ...img,
            orden: img.orden ?? idx,
            id_producto: id,
          }),
        ),
      );
    }
  }
}
