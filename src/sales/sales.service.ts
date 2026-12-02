import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { paginate, Pagination } from 'nestjs-typeorm-paginate';
import { Sale } from './sale.entity';
import { SaleDetail } from './sale-detail.entity';
import { ProductVariant } from '../products/entities/product-variant.entity';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { QueryDto } from '../common/dto/query.dto';
import { SystemLogsService } from '../system-logs/system-logs.service';
import { InventoryService } from '../inventory/inventory.service';
import { MailService } from '../mail/mail.service';
import { ShippingService } from '../shipping/shipping.service';
import { CouponsService } from '../coupons/coupons.service';
import { StoreConfigService } from '../store-config/store-config.service';
import {
  computeOrderTotals,
  generateOrderCode,
  resolveUnitPrice,
} from './sales-pricing.helper';

@Injectable()
export class SalesService {
  private readonly logger = new Logger(SalesService.name);

  constructor(
    @InjectRepository(Sale)
    private readonly saleRepository: Repository<Sale>,
    private readonly dataSource: DataSource,
    private readonly systemLogsService: SystemLogsService,
    private readonly inventoryService: InventoryService,
    private readonly mailService: MailService,
    private readonly shippingService: ShippingService,
    private readonly couponsService: CouponsService,
    private readonly storeConfigService: StoreConfigService,
  ) {}

  async create(
    dto: CreateSaleDto,
    authenticatedUserId?: number | null,
  ): Promise<Sale> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const config = await this.storeConfigService.getConfig();
      const isWhatsapp = dto.metodo_pago === 'WHATSAPP';
      const shouldDeductStock = !isWhatsapp;

      let subtotal = 0;
      let totalWeightKg = 0;
      const preparedDetails: Partial<SaleDetail>[] = [];

      for (const item of dto.detalles) {
        const variant = shouldDeductStock
          ? await this.inventoryService.reduceStockWithManager(
              queryRunner.manager,
              item.id_variante,
              item.cantidad,
            )
          : await queryRunner.manager.findOne(ProductVariant, {
              where: { id_variante: item.id_variante },
              relations: ['producto'],
            });

        if (!variant) {
          throw new NotFoundException(
            `Variante #${item.id_variante} no encontrada`,
          );
        }

        const unitPrice = resolveUnitPrice(variant, item.cantidad);
        const lineSubtotal = Number((unitPrice * item.cantidad).toFixed(2));
        subtotal += lineSubtotal;
        totalWeightKg +=
          Number(variant.producto?.peso_envio_kg || 8) * item.cantidad;

        preparedDetails.push({
          id_producto: variant.id_producto,
          id_variante: variant.id_variante,
          nombre_producto: variant.producto?.nombre || 'Silla JModulares',
          sku_variante: variant.sku,
          color_seleccionado: variant.color_nombre,
          cantidad: item.cantidad,
          precio_unitario: unitPrice,
          subtotal: lineSubtotal,
        });
      }

      let descuento = 0;
      let appliedCouponId: number | null = null;
      if (dto.codigo_cupon) {
        const couponRes = await this.couponsService.validateAndCompute(
          dto.codigo_cupon,
          subtotal,
        );
        descuento = couponRes.descuento;
        appliedCouponId = couponRes.coupon.id_cupon;
      }

      const shippingRes = await this.shippingService.calculate({
        tipo_entrega: dto.tipo_entrega,
        id_zona: dto.id_zona_envio,
        ciudad: dto.ciudad,
        provincia: dto.provincia,
        subtotal: Math.max(subtotal - descuento, 0),
        peso_total_kg: totalWeightKg,
      });

      const totals = computeOrderTotals({
        subtotal,
        descuento,
        costoEnvio: shippingRes.costo_envio,
        ivaPorcentaje: Number(config.iva_porcentaje ?? 15),
      });

      const initialStatus = isWhatsapp
        ? 'POR_COORDINAR_WHATSAPP'
        : dto.estado || 'PENDIENTE_PAGO';

      const sale = queryRunner.manager.create(Sale, {
        codigo_orden: generateOrderCode(),
        id_usuario: authenticatedUserId ?? null,
        cliente_nombre: dto.cliente_nombre,
        cliente_tipo_id: dto.cliente_tipo_id ?? null,
        cliente_identificacion: dto.cliente_identificacion ?? null,
        cliente_razon_social: dto.cliente_razon_social ?? null,
        cliente_email: dto.cliente_email,
        cliente_telefono: dto.cliente_telefono,
        tipo_entrega: dto.tipo_entrega,
        provincia: dto.provincia ?? shippingRes.zona?.provincia ?? null,
        ciudad: dto.ciudad ?? shippingRes.zona?.ciudad ?? null,
        direccion_entrega: dto.direccion_entrega ?? null,
        referencia_direccion: dto.referencia_direccion ?? null,
        fecha_entrega_preferida: dto.fecha_entrega_preferida ?? null,
        horario_entrega: dto.horario_entrega ?? null,
        notas_pedido: dto.notas_pedido ?? null,
        codigo_cupon: dto.codigo_cupon?.trim().toUpperCase() ?? null,
        ...totals,
        metodo_pago: dto.metodo_pago,
        estado: initialStatus,
        stock_descontado: shouldDeductStock,
      });

      const savedSale = await queryRunner.manager.save(Sale, sale);
      const detailEntities = preparedDetails.map((d) =>
        queryRunner.manager.create(SaleDetail, { ...d, venta: savedSale }),
      );
      await queryRunner.manager.save(SaleDetail, detailEntities);
      savedSale.detalles = detailEntities;

      await queryRunner.commitTransaction();

      if (appliedCouponId) {
        this.couponsService.incrementUsage(appliedCouponId).catch(() => {});
      }

      this.systemLogsService
        .create({
          usuario_id: savedSale.id_usuario,
          accion: 'ORDER_CREATED',
          detalles: {
            codigo_orden: savedSale.codigo_orden,
            total: savedSale.total,
            metodo_pago: savedSale.metodo_pago,
          },
        })
        .catch(() => {});

      this.mailService
        .sendMail({
          to: process.env.MAIL_USER || config.email_contacto,
          subject: `Nuevo Pedido ${savedSale.codigo_orden} - JModulares`,
          message: `<h2>Nuevo Pedido ${savedSale.codigo_orden}</h2><p>Cliente: ${savedSale.cliente_nombre} (${savedSale.cliente_telefono})</p><p>Método: ${savedSale.metodo_pago} | Total: $${savedSale.total.toFixed(2)}</p>`,
        })
        .catch(() => {});

      return savedSale;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Error creating order', err.stack);
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async findAll(queryDto: QueryDto): Promise<Pagination<Sale>> {
    const page = queryDto.page || 1;
    const limit = Math.min(queryDto.limit || 20, 100);
    const query = this.saleRepository
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.usuario', 'user')
      .leftJoinAndSelect('sale.detalles', 'details');

    if (queryDto.search) {
      query.where(
        '(sale.codigo_orden ILIKE :search OR sale.cliente_nombre ILIKE :search OR sale.cliente_email ILIKE :search)',
        { search: `%${queryDto.search}%` },
      );
    }

    query.orderBy('sale.id_venta', 'DESC');
    return paginate<Sale>(query, { page, limit });
  }

  async findOne(id: number): Promise<Sale | null> {
    return this.saleRepository.findOne({
      where: { id_venta: id },
      relations: [
        'usuario',
        'detalles',
        'detalles.producto',
        'detalles.variante',
      ],
    });
  }

  async findByOrderCode(codigoOrden: string): Promise<Sale | null> {
    return this.saleRepository.findOne({
      where: { codigo_orden: codigoOrden.trim().toUpperCase() },
      relations: ['detalles'],
    });
  }

  async update(id: number, dto: UpdateSaleDto): Promise<Sale | null> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const sale = await queryRunner.manager.findOne(Sale, {
        where: { id_venta: id },
        relations: ['detalles'],
      });
      if (!sale) {
        await queryRunner.rollbackTransaction();
        return null;
      }

      if (dto.estado === 'CANCELADO' && sale.stock_descontado) {
        for (const detail of sale.detalles) {
          if (detail.id_variante) {
            await this.inventoryService.restoreStockWithManager(
              queryRunner.manager,
              detail.id_variante,
              detail.cantidad,
            );
          }
        }
        sale.stock_descontado = false;
      } else if (
        dto.estado &&
        ['PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO'].includes(
          dto.estado,
        ) &&
        !sale.stock_descontado
      ) {
        for (const detail of sale.detalles) {
          if (detail.id_variante) {
            await this.inventoryService.reduceStockWithManager(
              queryRunner.manager,
              detail.id_variante,
              detail.cantidad,
            );
          }
        }
        sale.stock_descontado = true;
      }

      Object.assign(sale, dto);
      const saved = await queryRunner.manager.save(Sale, sale);
      await queryRunner.commitTransaction();
      return saved;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async markAsPaidByOrderCode(
    codigoOrden: string,
    transactionId: string,
  ): Promise<Sale> {
    const sale = await this.findByOrderCode(codigoOrden);
    if (!sale) {
      throw new NotFoundException(`Order ${codigoOrden} not found`);
    }
    const updated = await this.update(sale.id_venta, {
      estado: 'PAGADO',
      payphone_transaction_id: transactionId,
    });
    return updated || sale;
  }

  async remove(id: number): Promise<Sale | null> {
    const sale = await this.findOne(id);
    if (!sale) return null;
    return this.saleRepository.remove(sale);
  }

  async findByUser(userId: number): Promise<Sale[]> {
    return this.saleRepository.find({
      where: { id_usuario: userId },
      relations: ['detalles'],
      order: { fecha_venta: 'DESC' },
    });
  }

  async getTotalRevenue(): Promise<number> {
    const { sum } = await this.saleRepository
      .createQueryBuilder('sale')
      .select('SUM(sale.total)', 'sum')
      .where(
        "sale.estado IN ('PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO')",
      )
      .getRawOne();
    return Number(sum) || 0;
  }
}
