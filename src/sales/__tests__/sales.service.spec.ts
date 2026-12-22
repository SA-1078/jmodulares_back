import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { SalesService } from '../sales.service';
import { Sale } from '../sale.entity';
import { SystemLogsService } from '../../system-logs/system-logs.service';
import { InventoryService } from '../../inventory/inventory.service';
import { MailService } from '../../mail/mail.service';
import { ShippingService } from '../../shipping/shipping.service';
import { CouponsService } from '../../coupons/coupons.service';
import { StoreConfigService } from '../../store-config/store-config.service';

describe('SalesService', () => {
  let service: SalesService;

  const mockManager = {
    create: jest.fn((_entity, data) => data),
    save: jest.fn((_entity, data) => Promise.resolve(data)),
    findOne: jest.fn(),
    existsBy: jest.fn().mockResolvedValue(false),
  };

  const mockQueryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: mockManager,
  };

  const mockDataSource = {
    createQueryRunner: jest.fn(() => mockQueryRunner),
  };

  const mockInventoryService = {
    reduceStockWithManager: jest.fn(),
    restoreStockWithManager: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SalesService,
        {
          provide: getRepositoryToken(Sale),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            remove: jest.fn(),
            createQueryBuilder: jest.fn(),
          },
        },
        { provide: DataSource, useValue: mockDataSource },
        {
          provide: SystemLogsService,
          useValue: { create: jest.fn().mockResolvedValue({}) },
        },
        { provide: InventoryService, useValue: mockInventoryService },
        {
          provide: MailService,
          useValue: { sendMail: jest.fn().mockResolvedValue({}) },
        },
        {
          provide: ShippingService,
          useValue: {
            calculate: jest.fn().mockResolvedValue({
              costo_envio: 10,
              envio_gratis: false,
              dias_entrega_estimados: '24h',
              zona: null,
            }),
          },
        },
        {
          provide: CouponsService,
          useValue: {
            validateAndCompute: jest.fn(),
          },
        },
        {
          provide: StoreConfigService,
          useValue: {
            getConfig: jest.fn().mockResolvedValue({
              iva_porcentaje: 15,
              email_contacto: 'ventas@jmodulares.com',
            }),
          },
        },
      ],
    }).compile();

    service = module.get<SalesService>(SalesService);
    jest.clearAllMocks();
  });

  it('debería crear pedido de invitado con descuento transaccional de stock e IVA 15%', async () => {
    mockInventoryService.reduceStockWithManager.mockResolvedValue({
      id_variante: 5,
      id_producto: 2,
      sku: 'JM-AURA-NEG',
      color_nombre: 'Negro',
      precio_variante: 100,
      producto: { nombre: 'Silla Aura', precio_base: 100, peso_envio_kg: 12 },
    });

    const sale = await service.create({
      cliente_nombre: 'María López',
      cliente_email: 'maria@example.com',
      cliente_telefono: '0991112233',
      tipo_entrega: 'DOMICILIO',
      ciudad: 'Quito',
      metodo_pago: 'PAYPHONE',
      detalles: [{ id_variante: 5, cantidad: 2 }],
    });

    expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
    expect(mockInventoryService.reduceStockWithManager).toHaveBeenCalledWith(
      mockManager,
      5,
      2,
    );
    expect(sale.subtotal).toBe(200);
    expect(sale.impuesto_iva).toBe(30);
    expect(sale.costo_envio).toBe(10);
    expect(sale.total).toBe(240);
  });

  it.each([
    ['eliminado', { producto: null }],
    ['inactivo', { activo: false, producto: { precio_base: 100 } }],
  ])('rechaza un producto %s', async (_case, fields) => {
    mockInventoryService.reduceStockWithManager.mockResolvedValue({
      id_variante: 5,
      sku: 'JM-X',
      ...fields,
    });
    await expect(
      service.create({
        cliente_nombre: 'Pedro',
        cliente_email: 'pedro@example.com',
        cliente_telefono: '0991112233',
        tipo_entrega: 'RETIRO_LOCAL',
        metodo_pago: 'PAYPHONE',
        detalles: [{ id_variante: 5, cantidad: 1 }],
      }),
    ).rejects.toThrow('ya no está disponible');
    expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
  });

  it('debería hacer rollback si falla el stock', async () => {
    mockInventoryService.reduceStockWithManager.mockRejectedValue(
      new Error('Stock insuficiente'),
    );

    await expect(
      service.create({
        cliente_nombre: 'Pedro',
        cliente_email: 'pedro@example.com',
        cliente_telefono: '0991112233',
        tipo_entrega: 'RETIRO_LOCAL',
        metodo_pago: 'PAYPHONE',
        detalles: [{ id_variante: 5, cantidad: 99 }],
      }),
    ).rejects.toThrow('Stock insuficiente');
    expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
  });
});
