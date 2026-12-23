import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SalesService } from '../sales/sales.service';
import { InventoryService } from '../inventory/inventory.service';
import { UsersService } from '../users/users.service';
import { Sale } from '../sales/sale.entity';
import { SaleDetail } from '../sales/sale-detail.entity';
import {
  ecuadorDayEnd,
  ecuadorDayStart,
  toEcuadorIso,
} from '../common/utils/date.util';
import { buildSalesCsv } from './reports-export.helper';

const CONFIRMED_STATUSES = ['PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO'];

export interface AnalyticsFilter {
  from?: string;
  to?: string;
  estado?: string;
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Sale)
    private readonly saleRepository: Repository<Sale>,
    @InjectRepository(SaleDetail)
    private readonly detailRepository: Repository<SaleDetail>,
    private readonly salesService: SalesService,
    private readonly inventoryService: InventoryService,
    private readonly usersService: UsersService,
  ) {}

  private parseRange(from?: string, to?: string) {
    const start = from ? ecuadorDayStart(from) : null;
    const end = to ? ecuadorDayEnd(to) : null;
    return {
      start: start && !Number.isNaN(start.getTime()) ? start : null,
      end: end && !Number.isNaN(end.getTime()) ? end : null,
    };
  }

  async getDashboardStats() {
    const [salesData, usersData, lowStock, totalRevenue, inventoryData] =
      await Promise.all([
        this.salesService.findAll({ page: 1, limit: 1 }),
        this.usersService.findAll({ page: 1, limit: 1 }),
        this.inventoryService.findLowStock(),
        this.salesService.getTotalRevenue(),
        this.inventoryService.findAll({ page: 1, limit: 1 }),
      ]);

    const confirmedCount = await this.saleRepository
      .createQueryBuilder('sale')
      .where('sale.estado IN (:...statuses)', { statuses: CONFIRMED_STATUSES })
      .getCount();

    const pendingOrdersCount = await this.saleRepository
      .createQueryBuilder('sale')
      .where('sale.estado IN (:...statuses)', {
        statuses: ['PENDIENTE_PAGO', 'POR_COORDINAR_WHATSAPP'],
      })
      .getCount();

    const averageOrderValue =
      confirmedCount > 0
        ? Number((totalRevenue / confirmedCount).toFixed(2))
        : 0;

    return {
      totalSalesCount: salesData.meta.totalItems || 0,
      confirmedSalesCount: confirmedCount,
      pendingOrdersCount,
      averageOrderValue,
      totalUsers: usersData.meta.totalItems || 0,
      totalInventoryItems: inventoryData.meta.totalItems || 0,
      lowStockItems: lowStock.length,
      totalRevenue,
    };
  }

  async getSalesAnalytics(filter: AnalyticsFilter = {}) {
    const { start, end } = this.parseRange(filter.from, filter.to);
    const qb = this.saleRepository
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.detalles', 'detail')
      .orderBy('sale.fecha_venta', 'ASC');

    if (start) qb.andWhere('sale.fecha_venta >= :start', { start });
    if (end) qb.andWhere('sale.fecha_venta <= :end', { end });

    const sales = await qb.getMany();
    const confirmed = sales.filter((s) =>
      CONFIRMED_STATUSES.includes(s.estado),
    );

    const totalRevenue = Number(
      confirmed.reduce((acc, s) => acc + Number(s.total || 0), 0).toFixed(2),
    );
    const totalUnits = confirmed.reduce(
      (acc, s) =>
        acc + (s.detalles || []).reduce((sum, d) => sum + d.cantidad, 0),
      0,
    );

    const periodMap = new Map<string, { ingresos: number; pedidos: number }>();
    const productMap = new Map<
      string,
      { unidades: number; ingresos: number }
    >();
    const paymentMap = new Map<string, { pedidos: number; ingresos: number }>();
    const statusMap = new Map<string, number>();

    for (const s of sales) {
      statusMap.set(s.estado, (statusMap.get(s.estado) || 0) + 1);
    }

    for (const s of confirmed) {
      const dayKey = toEcuadorIso(s.fecha_venta).slice(0, 10);
      const dayPrev = periodMap.get(dayKey) || { ingresos: 0, pedidos: 0 };
      dayPrev.ingresos = Number(
        (dayPrev.ingresos + Number(s.total)).toFixed(2),
      );
      dayPrev.pedidos += 1;
      periodMap.set(dayKey, dayPrev);

      const payKey = s.metodo_pago || 'OTRO';
      const payPrev = paymentMap.get(payKey) || { pedidos: 0, ingresos: 0 };
      payPrev.pedidos += 1;
      payPrev.ingresos = Number(
        (payPrev.ingresos + Number(s.total)).toFixed(2),
      );
      paymentMap.set(payKey, payPrev);

      for (const d of s.detalles || []) {
        const prev = productMap.get(d.nombre_producto) || {
          unidades: 0,
          ingresos: 0,
        };
        prev.unidades += d.cantidad;
        prev.ingresos = Number(
          (prev.ingresos + Number(d.subtotal || 0)).toFixed(2),
        );
        productMap.set(d.nombre_producto, prev);
      }
    }

    const revenueByPeriod = Array.from(periodMap.entries()).map(
      ([fecha, val]) => ({ fecha, ...val }),
    );
    const topProducts = Array.from(productMap.entries())
      .map(([nombre, val]) => ({ nombre, ...val }))
      .sort((a, b) => b.unidades - a.unidades)
      .slice(0, 5);
    const byPaymentMethod = Array.from(paymentMap.entries()).map(
      ([metodo, val]) => ({ metodo, ...val }),
    );
    const byStatus = Array.from(statusMap.entries()).map(([estado, total]) => ({
      estado,
      total,
    }));

    return {
      summary: {
        totalRevenue,
        confirmedOrders: confirmed.length,
        totalOrders: sales.length,
        totalUnits,
        averageOrderValue:
          confirmed.length > 0
            ? Number((totalRevenue / confirmed.length).toFixed(2))
            : 0,
      },
      revenueByPeriod,
      topProducts,
      byPaymentMethod,
      byStatus,
    };
  }

  async exportSalesCsv(filter: AnalyticsFilter = {}): Promise<string> {
    const { start, end } = this.parseRange(filter.from, filter.to);
    const qb = this.saleRepository
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.detalles', 'detail')
      .orderBy('sale.fecha_venta', 'DESC');

    if (start) qb.andWhere('sale.fecha_venta >= :start', { start });
    if (end) qb.andWhere('sale.fecha_venta <= :end', { end });
    if (filter.estado && filter.estado !== 'TODOS') {
      qb.andWhere('sale.estado = :estado', { estado: filter.estado });
    }

    const sales = await qb.getMany();
    return buildSalesCsv(sales);
  }
}
