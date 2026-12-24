import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Pagination } from 'nestjs-typeorm-paginate';
import { Sale } from './sale.entity';
import { SaleDetail } from './sale-detail.entity';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { QuerySalesDto } from './dto/query-sales.dto';
import { SystemLogsService } from '../system-logs/system-logs.service';
import { InventoryService } from '../inventory/inventory.service';
import { MailService } from '../mail/mail.service';
import { ShippingService } from '../shipping/shipping.service';
import { CouponsService } from '../coupons/coupons.service';
import { StoreConfigService } from '../store-config/store-config.service';
import { computeOrderTotals } from './sales-pricing.helper';
import {
  buildCustomerAndDelivery,
  buildUniqueOrderCode,
} from './sales-builder.helper';
import { paginateSales, sumConfirmedRevenue } from './sales-query.helper';
import { OrderStatus } from './sales-state-machine.helper';
import { prepareSaleDetails } from './sales-details.helper';
import { reserveCouponUsage } from '../coupons/coupon-usage.helper';
import { notifyOrderCreated } from './sales-notifications.helper';
import {
  cancelExpiredOrders,
  EXPIRATION_CHECK_INTERVAL_MS,
} from './sales-expiration.helper';
import {
  removeOrderSafely,
  updateOrderWithStateMachine,
} from './sales-lifecycle.helper';

@Injectable()
export class SalesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SalesService.name);
  private expirationTimer?: NodeJS.Timeout;
  private lastExpirationCheck = 0;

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

  onModuleInit() {
    // En serverless no hay proceso permanente: se revisa con las visitas
    if (process.env.VERCEL === '1') return;
    this.expirationTimer = setInterval(
      () => void this.releaseExpiredOrders(),
      EXPIRATION_CHECK_INTERVAL_MS,
    );
    this.expirationTimer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.expirationTimer);
  }

  /** Cancela los pedidos sin pagar vencidos y devuelve su stock. */
  async releaseExpiredOrders(): Promise<void> {
    this.lastExpirationCheck = Date.now();
    await cancelExpiredOrders(this.saleRepository, this.logger, (id, dto) =>
      this.update(id, dto),
    );
  }

  /** Como mucho una revisión por intervalo en cada instancia. */
  async releaseExpiredOrdersIfDue(): Promise<void> {
    if (Date.now() - this.lastExpirationCheck < EXPIRATION_CHECK_INTERVAL_MS) {
      return;
    }
    await this.releaseExpiredOrders();
  }

  async create(
    dto: CreateSaleDto,
    authenticatedUserId?: number | null,
  ): Promise<Sale> {
    await this.releaseExpiredOrdersIfDue();
    // Todo lo que consulte la base dentro de la transacción debe usar su misma
    // conexión: pedir otra bloquea el checkout cuando el pool se agota.
    const config = await this.storeConfigService.getConfig();
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const isWhatsapp = dto.metodo_pago === 'WHATSAPP';
      const shouldDeductStock = !isWhatsapp;

      const { subtotal, totalWeightKg, preparedDetails } =
        await prepareSaleDetails(
          queryRunner.manager,
          this.inventoryService,
          dto.detalles,
          shouldDeductStock,
        );

      let descuento = 0;
      if (dto.codigo_cupon) {
        const couponRes = await this.couponsService.validateAndCompute(
          dto.codigo_cupon,
          subtotal,
          queryRunner.manager,
        );
        descuento = couponRes.descuento;
        await reserveCouponUsage(
          queryRunner.manager,
          couponRes.coupon.id_cupon,
        );
      }

      const shippingRes = await this.shippingService.calculate(
        {
          tipo_entrega: dto.tipo_entrega,
          id_zona: dto.id_zona_envio,
          ciudad: dto.ciudad,
          provincia: dto.provincia,
          subtotal: Math.max(subtotal - descuento, 0),
          peso_total_kg: totalWeightKg,
        },
        { manager: queryRunner.manager, config },
      );

      const totals = computeOrderTotals({
        subtotal,
        descuento,
        costoEnvio: shippingRes.costo_envio,
        ivaPorcentaje: Number(config.iva_porcentaje ?? 15),
      });

      const initialStatus: OrderStatus = isWhatsapp
        ? 'POR_COORDINAR_WHATSAPP'
        : 'PENDIENTE_PAGO';

      const sale = queryRunner.manager.create(Sale, {
        codigo_orden: await buildUniqueOrderCode(queryRunner.manager),
        id_usuario: authenticatedUserId ?? null,
        ...buildCustomerAndDelivery(dto, shippingRes.zona),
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

      notifyOrderCreated(
        {
          systemLogsService: this.systemLogsService,
          mailService: this.mailService,
          adminEmail: config.email_contacto,
        },
        savedSale,
      );

      return savedSale;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Error creating order', err.stack);
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async findAll(queryDto: QuerySalesDto): Promise<Pagination<Sale>> {
    return paginateSales(this.saleRepository, queryDto);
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

  async update(
    id: number,
    dto: UpdateSaleDto,
    actorUserId?: number | null,
  ): Promise<Sale | null> {
    return updateOrderWithStateMachine(
      {
        dataSource: this.dataSource,
        inventoryService: this.inventoryService,
        systemLogsService: this.systemLogsService,
      },
      id,
      dto,
      actorUserId,
    );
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

  async remove(id: number, actorUserId?: number | null): Promise<Sale | null> {
    return removeOrderSafely(
      {
        dataSource: this.dataSource,
        inventoryService: this.inventoryService,
        systemLogsService: this.systemLogsService,
      },
      id,
      actorUserId,
    );
  }

  async findByUser(userId: number): Promise<Sale[]> {
    return this.saleRepository.find({
      where: { id_usuario: userId },
      relations: ['detalles'],
      order: { fecha_venta: 'DESC' },
    });
  }

  async getTotalRevenue(): Promise<number> {
    return sumConfirmedRevenue(this.saleRepository);
  }
}
