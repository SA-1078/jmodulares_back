import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { paginate, Pagination } from 'nestjs-typeorm-paginate';
import { Product } from './entities/product.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { ProductImage } from './entities/product-image.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { applyProductFilters } from './products-query.helper';
import { toSlug } from '../common/utils/slug.util';
import { ViewHistoryService } from '../view-history/view-history.service';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductVariant)
    private readonly variantRepository: Repository<ProductVariant>,
    @InjectRepository(ProductImage)
    private readonly imageRepository: Repository<ProductImage>,
    @Inject(forwardRef(() => ViewHistoryService))
    private readonly viewHistoryService: ViewHistoryService,
  ) {}

  private async buildUniqueSlug(
    baseName: string,
    excludeId?: number,
  ): Promise<string> {
    const base = toSlug(baseName) || 'silla';
    let candidate = base;
    let counter = 1;

    while (true) {
      const existing = await this.productRepository.findOne({
        where: { slug: candidate },
        withDeleted: true,
      });
      if (!existing || existing.id_producto === excludeId) {
        return candidate;
      }
      counter += 1;
      candidate = `${base}-${counter}`;
    }
  }

  async create(dto: CreateProductDto): Promise<Product> {
    try {
      const { variantes, imagenes, stock, ...productFields } = dto;
      const slug = await this.buildUniqueSlug(dto.slug || dto.nombre);

      const defaultImage =
        dto.imagen_principal ||
        imagenes?.find((img) => img.es_principal)?.url ||
        imagenes?.[0]?.url ||
        null;

      const product = this.productRepository.create({
        ...productFields,
        slug,
        imagen_principal: defaultImage,
      });
      const saved = await this.productRepository.save(product);

      const variantList =
        variantes && variantes.length > 0
          ? variantes
          : [
              {
                sku: `${(dto.sku_base || slug).toUpperCase().slice(0, 24)}-STD`,
                color_nombre: 'Negro',
                color_hex: '#1F2937',
                stock_actual: stock ?? 10,
                imagen_url: defaultImage ?? undefined,
              },
            ];

      const createdVariants = variantList.map((v) =>
        this.variantRepository.create({ ...v, id_producto: saved.id_producto }),
      );
      await this.variantRepository.save(createdVariants);

      if (imagenes && imagenes.length > 0) {
        const createdImages = imagenes.map((img, idx) =>
          this.imageRepository.create({
            ...img,
            orden: img.orden ?? idx,
            id_producto: saved.id_producto,
          }),
        );
        await this.imageRepository.save(createdImages);
      }

      return this.findOne(saved.id_producto);
    } catch (err) {
      this.logger.error('Error creating product', err.stack);
      throw new InternalServerErrorException('Failed to create product');
    }
  }

  async findAll(queryDto: QueryProductsDto): Promise<Pagination<Product>> {
    try {
      const page = queryDto.page || 1;
      const limit = Math.min(queryDto.limit || 24, 100);
      const query = this.productRepository
        .createQueryBuilder('product')
        .leftJoinAndSelect('product.categoria', 'category')
        .leftJoinAndSelect('product.variantes', 'variant')
        .leftJoinAndSelect('product.imagenes', 'image');

      applyProductFilters(query, queryDto);
      return await paginate<Product>(query, { page, limit });
    } catch (err) {
      this.logger.error('Error retrieving products', err.stack);
      throw new InternalServerErrorException('Failed to retrieve products');
    }
  }

  async findOne(id: number): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: { id_producto: id },
      relations: ['categoria', 'variantes', 'imagenes'],
    });
    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }
    return product;
  }

  async findBySlug(slug: string): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: { slug },
      relations: ['categoria', 'variantes', 'imagenes'],
    });
    if (!product) {
      throw new NotFoundException(`Product with slug "${slug}" not found`);
    }
    return product;
  }

  async findVariantById(variantId: number): Promise<ProductVariant> {
    const variant = await this.variantRepository.findOne({
      where: { id_variante: variantId },
      relations: ['producto', 'producto.categoria'],
    });
    if (!variant) {
      throw new NotFoundException(`Variant with ID ${variantId} not found`);
    }
    return variant;
  }

  async update(id: number, dto: UpdateProductDto): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: { id_producto: id },
    });
    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    const { variantes, imagenes, stock: _stock, ...fields } = dto;
    if (fields.slug || (fields.nombre && fields.nombre !== product.nombre)) {
      fields.slug = await this.buildUniqueSlug(
        fields.slug || fields.nombre || product.nombre,
        id,
      );
    }

    Object.assign(product, fields);
    await this.productRepository.save(product);

    if (variantes) {
      const keptIds = variantes
        .map((v) => v.id_variante)
        .filter((vid): vid is number => typeof vid === 'number');

      if (keptIds.length > 0) {
        await this.variantRepository.delete({
          id_producto: id,
          id_variante: Not(In(keptIds)),
        });
      } else {
        await this.variantRepository.delete({ id_producto: id });
      }

      for (const v of variantes) {
        if (v.id_variante) {
          await this.variantRepository.update(
            { id_variante: v.id_variante, id_producto: id },
            v,
          );
        } else {
          await this.variantRepository.save(
            this.variantRepository.create({ ...v, id_producto: id }),
          );
        }
      }
    }

    if (imagenes) {
      await this.imageRepository.delete({ id_producto: id });
      if (imagenes.length > 0) {
        await this.imageRepository.save(
          imagenes.map((img, idx) =>
            this.imageRepository.create({
              ...img,
              orden: img.orden ?? idx,
              id_producto: id,
            }),
          ),
        );
      }
    }

    return this.findOne(id);
  }

  async remove(id: number, type: 'soft' | 'hard' = 'soft'): Promise<void> {
    await this.findOne(id);
    if (type === 'hard') {
      await this.viewHistoryService.removeViewsByProductId(id);
      await this.productRepository.delete(id);
    } else {
      await this.productRepository.softDelete(id);
    }
  }

  async restore(id: number): Promise<void> {
    await this.productRepository.restore(id);
  }

  async findByIds(ids: number[]): Promise<Product[]> {
    if (!ids.length) return [];
    return this.productRepository.find({
      where: { id_producto: In(ids) },
      relations: ['categoria', 'variantes'],
    });
  }

  async findAllActiveSlugs(): Promise<
    Array<{ slug: string; fecha_actualizacion: Date }>
  > {
    return this.productRepository.find({
      select: ['slug', 'fecha_actualizacion'],
    });
  }
}
