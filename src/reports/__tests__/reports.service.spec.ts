import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ReportsService } from '../reports.service';
import { Sale } from '../../sales/sale.entity';
import { SaleDetail } from '../../sales/sale-detail.entity';
import { SalesService } from '../../sales/sales.service';
import { InventoryService } from '../../inventory/inventory.service';
import { UsersService } from '../../users/users.service';
import { buildSalesCsv } from '../reports-export.helper';

describe('ReportsService & CSV export', () => {
  let service: ReportsService;

  const mockSales = [
    {
      id_venta: 1,
      codigo_orden: 'JM-2026-0001',
      estado: 'PAGADO',
      cliente_nombre: 'Ana, Pérez',
      cliente_email: 'ana@test.com',
      cliente_telefono: '0991112222',
      tipo_entrega: 'DOMICILIO',
      provincia: 'Pichincha',
      ciudad: 'Quito',
      metodo_pago: 'PAYPHONE',
      subtotal: 200,
      descuento: 20,
      costo_envio: 0,
      impuesto_iva: 27,
      total: 207,
      fecha_venta: new Date('2026-11-30T15:00:00Z'),
      detalles: [
        {
          nombre_producto: 'Silla Ergonómica Pro',
          color_seleccionado: 'Negro',
          cantidad: 2,
          subtotal: 200,
        },
      ],
    },
  ];

  const mockQb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(mockSales),
    getCount: jest.fn().mockResolvedValue(1),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        {
          provide: getRepositoryToken(Sale),
          useValue: { createQueryBuilder: jest.fn(() => mockQb) },
        },
        { provide: getRepositoryToken(SaleDetail), useValue: {} },
        {
          provide: SalesService,
          useValue: { findAll: jest.fn(), getTotalRevenue: jest.fn() },
        },
        {
          provide: InventoryService,
          useValue: { findLowStock: jest.fn(), findAll: jest.fn() },
        },
        { provide: UsersService, useValue: { findAll: jest.fn() } },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
    jest.clearAllMocks();
    mockQb.getMany.mockResolvedValue(mockSales);
  });

  it('debería calcular analíticas de ingresos, top productos y métodos de pago', async () => {
    const res = await service.getSalesAnalytics({
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(res.summary.totalRevenue).toBe(207);
    expect(res.summary.totalUnits).toBe(2);
    expect(res.topProducts[0].nombre).toBe('Silla Ergonómica Pro');
    expect(res.byPaymentMethod[0].metodo).toBe('PAYPHONE');
  });

  it('debería generar CSV con BOM UTF-8 y escapar comas correctamente', () => {
    const csv = buildSalesCsv(mockSales as unknown as Sale[]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Ana, Pérez"');
    expect(csv).toContain('JM-2026-0001');
  });

  it('neutraliza fórmulas en el CSV sin alterar teléfonos', () => {
    const csv = buildSalesCsv([
      {
        ...mockSales[0],
        cliente_nombre: '=HYPERLINK("http://x")',
        cliente_telefono: '+593991112222',
      },
    ] as unknown as Sale[]);
    expect(csv).toContain(`"'=HYPERLINK`);
    expect(csv).toContain(',+593991112222,');
  });

  it('agrupa las ventas por día de Ecuador', async () => {
    // 21:00 del 30 de noviembre en Ecuador ya es 1 de diciembre en UTC
    mockQb.getMany.mockResolvedValue([
      { ...mockSales[0], fecha_venta: new Date('2026-12-01T02:00:00Z') },
    ]);
    const res = await service.getSalesAnalytics({ to: '2026-11-30' });
    expect(res.revenueByPeriod[0].fecha).toBe('2026-11-30');
    expect(mockQb.andWhere).toHaveBeenCalledWith(expect.any(String), {
      end: new Date('2026-12-01T04:59:59.999Z'),
    });
  });
});
