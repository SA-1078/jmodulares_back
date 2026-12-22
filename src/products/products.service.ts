import {
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { paginate, Pagination } from 'nestjs-typeorm-paginate';
import { Product } from './entities/product.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { ProductImage } from './entities/product-image.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { applyProductFilters } from './products-query.helper';
import { loadProductFacets, ProductFacets } from './products-facets.helper';
import { attachProductRelations } from './products-relations.helper';
import { syncProductChildren } from './products-children.helper';
import { toSlug } from '../common/utils/slug.util';
import { isInvalidDataError } from '../database/invalid-data.filter';
import { ViewHistoryService } from '../view-history/view-history.service';

const RELATIONS_ORDER = {
  variantes: { id_variante: 'ASC' },
  imagenes: { orden: 'ASC' },
} as const;

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductVariant)
    private readonly variantRepository: Repository<ProductVariant>,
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

  private rethrowSaveError(err: any, message: string): never {
    if (err instanceof HttpException || isInvalidDataError(err)) throw err;
    if (err.code === '23505') {
      throw new ConflictException(
        'Ya existe un producto o variante con ese SKU o slug. No se guardó ningún cambio.',
      );
    }
    this.logger.error(message, err.stack);
    throw new InternalServerErrorException(message);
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

      const savedId = await this.productRepository.manager.transaction(
        async (manager) => {
          const productRepository = manager.getRepository(Product);
          const variantRepository = manager.getRepository(ProductVariant);
          const imageRepository = manager.getRepository(ProductImage);
          const saved = await productRepository.save(
            productRepository.create({
              ...productFields,
              slug,
              imagen_principal: defaultImage,
            }),
          );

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
            variantRepository.create({ ...v, id_producto: saved.id_producto }),
          );
          await variantRepository.save(createdVariants);

          if (imagenes && imagenes.length > 0) {
            const createdImages = imagenes.map((img, idx) =>
              imageRepository.create({
                ...img,
                orden: img.orden ?? idx,
                id_producto: saved.id_producto,
              }),
            );
            await imageRepository.save(createdImages);
          }
          return saved.id_producto;
        },
      );

      return await this.findOne(savedId);
    } catch (err) {
      this.rethrowSaveError(err, 'Failed to create product');
    }
  }

  async findAll(queryDto: QueryProductsDto): Promise<Pagination<Product>> {
    try {
      const page = queryDto.page || 1;
      const limit = Math.min(queryDto.limit || 24, 100);
      const query = this.productRepository
        .createQueryBuilder('product')
        .leftJoinAndSelect('product.categoria', 'category');

      applyProductFilters(query, queryDto);
      const result = await paginate<Product>(query, { page, limit });
      await attachProductRelations(this.productRepository, result.items);
      return result;
    } catch (err) {
      this.logger.error('Error retrieving products', err.stack);
      throw new InternalServerErrorException('Failed to retrieve products');
    }
  }

  async getFacets(categoriaSlug?: string): Promise<ProductFacets> {
    return loadProductFacets(this.productRepository, categoriaSlug);
  }

  async findOne(id: number): Promise<Product> {
    const product = await this.productRepository.findOne({
      where: { id_producto: id },
      relations: ['categoria', 'variantes', 'imagenes'],
      order: RELATIONS_ORDER,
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
      order: RELATIONS_ORDER,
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
    if (!variant?.producto || variant.activo === false) {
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

    try {
      await this.productRepository.manager.transaction(async (manager) => {
        const productRepository = manager.getRepository(Product);
        Object.assign(product, fields);
        await productRepository.save(product);

        await syncProductChildren(manager, id, { variantes, imagenes });
      });
    } catch (err) {
      this.rethrowSaveError(err, 'Failed to update product');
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
