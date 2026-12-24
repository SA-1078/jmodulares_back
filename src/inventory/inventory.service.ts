import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { paginate, Pagination } from 'nestjs-typeorm-paginate';
import { ProductVariant } from '../products/entities/product-variant.entity';
import { UpdateInventoryDto } from './dto/update-inventory.dto';
import { buildVariantUpdate } from './variant-update.util';
import { QueryDto } from '../common/dto/query.dto';

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(ProductVariant)
    private readonly variantRepository: Repository<ProductVariant>,
  ) {}

  async findAll(queryDto: QueryDto): Promise<Pagination<ProductVariant>> {
    const page = queryDto.page || 1;
    const limit = Math.min(queryDto.limit || 50, 100);
    const query = this.variantRepository
      .createQueryBuilder('variant')
      .addSelect('variant.ubicacion_bodega')
      .leftJoinAndSelect('variant.producto', 'producto')
      .leftJoinAndSelect('producto.categoria', 'categoria');

    if (queryDto.search) {
      query.where(
        '(variant.sku ILIKE :search OR variant.color_nombre ILIKE :search OR producto.nombre ILIKE :search)',
        { search: `%${queryDto.search}%` },
      );
    }

    query.orderBy('variant.stock_actual', 'ASC');
    return paginate<ProductVariant>(query, { page, limit });
  }

  async findLowStock(): Promise<ProductVariant[]> {
    return this.variantRepository
      .createQueryBuilder('variant')
      .addSelect('variant.ubicacion_bodega')
      .leftJoinAndSelect('variant.producto', 'producto')
      .where('variant.stock_actual <= variant.stock_minimo_alerta')
      .andWhere('variant.activo = true')
      .orderBy('variant.stock_actual', 'ASC')
      .getMany();
  }

  async findOne(variantId: number): Promise<ProductVariant> {
    const variant = await this.variantRepository
      .createQueryBuilder('variant')
      .addSelect('variant.ubicacion_bodega')
      .leftJoinAndSelect('variant.producto', 'producto')
      .leftJoinAndSelect('producto.categoria', 'categoria')
      .where('variant.id_variante = :variantId', { variantId })
      .getOne();
    if (!variant) {
      throw new NotFoundException(`Variant with ID ${variantId} not found`);
    }
    return variant;
  }

  async update(
    variantId: number,
    dto: UpdateInventoryDto,
  ): Promise<ProductVariant> {
    const variant = await this.findOne(variantId);
    // Solo se escriben los campos enviados: guardar la entidad completa pisaría
    // el stock vendido desde que se leyó
    const changes = buildVariantUpdate(dto);
    if (Object.values(changes).every((value) => value === undefined)) {
      return variant;
    }
    await this.variantRepository.update({ id_variante: variantId }, changes);
    return this.findOne(variantId);
  }

  async reduceStockWithManager(
    manager: EntityManager,
    variantId: number,
    quantity: number,
  ): Promise<ProductVariant> {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new BadRequestException('La cantidad debe ser un entero mayor a 0');
    }
    const variant = await manager.findOne(ProductVariant, {
      where: { id_variante: variantId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!variant) {
      throw new NotFoundException(`Variante #${variantId} no encontrada`);
    }
    if (variant.stock_actual < quantity) {
      throw new BadRequestException(
        `Stock insuficiente para SKU ${variant.sku}. Disponible: ${variant.stock_actual}, Solicitado: ${quantity}`,
      );
    }
    variant.stock_actual -= quantity;
    await manager.save(ProductVariant, variant);

    const hydrated = await manager.findOne(ProductVariant, {
      where: { id_variante: variantId },
      relations: ['producto'],
    });
    return hydrated || variant;
  }

  async restoreStockWithManager(
    manager: EntityManager,
    variantId: number,
    quantity: number,
  ): Promise<void> {
    const variant = await manager.findOne(ProductVariant, {
      where: { id_variante: variantId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!variant) return;
    variant.stock_actual += quantity;
    await manager.save(ProductVariant, variant);
  }
}
