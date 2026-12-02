import { BadRequestException } from '@nestjs/common';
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
import {
  assertDeletableOrderStatus,
  assertPayableOrderStatus,
  assertValidOrderTransition,
  getAllowedNextStatuses,
} from '../sales-state-machine.helper';

describe('Sales State Machine & Lifecycle Rules', () => {
  let service: SalesService;

  const mockManager = {
    create: jest.fn((_entity, data) => data),
    save: jest.fn((_entity, data) => Promise.resolve(data)),
    findOne: jest.fn(),
    remove: jest.fn((_entity, data) => Promise.resolve(data)),
  };

  const mockQueryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: mockManager,
  };

  const mockInventoryService = {
    reduceStockWithManager: jest.fn().mockResolvedValue({}),
    restoreStockWithManager: jest.fn().mockResolvedValue({}),
  };

  const mockSystemLogsService = {
    create: jest.fn().mockResolvedValue({}),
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
        {
          provide: DataSource,
          useValue: { createQueryRunner: jest.fn(() => mockQueryRunner) },
        },
        { provide: SystemLogsService, useValue: mockSystemLogsService },
        { provide: InventoryService, useValue: mockInventoryService },
        {
          provide: MailService,
          useValue: { sendMail: jest.fn().mockResolvedValue({}) },
        },
        {
          provide: ShippingService,
          useValue: { calculate: jest.fn() },
        },
        {
          provide: CouponsService,
          useValue: {
            validateAndCompute: jest.fn(),
            incrementUsage: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: StoreConfigService,
          useValue: { getConfig: jest.fn().mockResolvedValue({}) },
        },
      ],
    }).compile();

    service = module.get<SalesService>(SalesService);
    jest.clearAllMocks();
  });

  it('bloquea retrocesos de estado y cancelación post-pago', () => {
    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'PAGADO',
        nextStatus: 'PENDIENTE_PAGO',
        tipoEntrega: 'DOMICILIO',
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'PAGADO',
        nextStatus: 'CANCELADO',
        tipoEntrega: 'DOMICILIO',
        motivo: 'Intento cancelar pagado',
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'ENTREGADO',
        nextStatus: 'ENVIADO',
        tipoEntrega: 'DOMICILIO',
      }),
    ).toThrow(BadRequestException);
  });

  it('exige flujo paso a paso en DOMICILIO pero permite salto a ENTREGADO en RETIRO_LOCAL', () => {
    expect(getAllowedNextStatuses('PAGADO', 'DOMICILIO')).toEqual([
      'EN_PREPARACION',
      'REEMBOLSADO',
    ]);
    expect(getAllowedNextStatuses('PAGADO', 'RETIRO_LOCAL')).toEqual([
      'EN_PREPARACION',
      'ENTREGADO',
      'REEMBOLSADO',
    ]);
    expect(getAllowedNextStatuses('REEMBOLSADO', 'DOMICILIO')).toEqual([]);
    expect(getAllowedNextStatuses('CANCELADO', 'RETIRO_LOCAL')).toEqual([]);
  });

  it('exige motivo obligatorio al cancelar o reembolsar', () => {
    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'PAGADO',
        nextStatus: 'REEMBOLSADO',
        tipoEntrega: 'DOMICILIO',
        motivo: '  ',
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'PENDIENTE_PAGO',
        nextStatus: 'CANCELADO',
        tipoEntrega: 'DOMICILIO',
      }),
    ).toThrow(BadRequestException);
  });

  it('en REEMBOLSADO solo devuelve stock cuando restaurar_stock es true y audita en system_logs', async () => {
    const baseSale = {
      id_venta: 10,
      codigo_orden: 'JM-2026-111111',
      estado: 'ENTREGADO',
      tipo_entrega: 'DOMICILIO',
      stock_descontado: true,
      detalles: [{ id_variante: 4, cantidad: 2 }],
    };

    mockManager.findOne.mockResolvedValueOnce({ ...baseSale });
    await service.update(
      10,
      {
        estado: 'REEMBOLSADO',
        motivo_cambio: 'Pistón dañado por garantía',
        restaurar_stock: false,
      },
      99,
    );
    expect(mockInventoryService.restoreStockWithManager).not.toHaveBeenCalled();
    expect(mockSystemLogsService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        usuario_id: 99,
        accion: 'ORDER_STATUS_CHANGED',
        detalles: expect.objectContaining({
          estado_anterior: 'ENTREGADO',
          estado_nuevo: 'REEMBOLSADO',
          motivo: 'Pistón dañado por garantía',
          stock_restaurado: false,
        }),
      }),
    );

    jest.clearAllMocks();
    mockManager.findOne.mockResolvedValueOnce({ ...baseSale });
    await service.update(
      10,
      {
        estado: 'REEMBOLSADO',
        motivo_cambio: 'Cancelado antes de despacho, caja sellada',
        restaurar_stock: true,
      },
      99,
    );
    expect(mockInventoryService.restoreStockWithManager).toHaveBeenCalledWith(
      mockManager,
      4,
      2,
    );
    expect(mockSystemLogsService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        detalles: expect.objectContaining({ stock_restaurado: true }),
      }),
    );
  });

  it('bloquea borrado físico de pedidos pagados o reembolsados y devuelve stock al borrar PENDIENTE_PAGO', async () => {
    expect(() => assertDeletableOrderStatus('PAGADO')).toThrow(
      BadRequestException,
    );
    expect(() => assertDeletableOrderStatus('REEMBOLSADO')).toThrow(
      BadRequestException,
    );
    expect(() => assertPayableOrderStatus('PAGADO')).toThrow(
      BadRequestException,
    );

    mockManager.findOne.mockResolvedValueOnce({
      id_venta: 20,
      codigo_orden: 'JM-2026-222222',
      estado: 'PENDIENTE_PAGO',
      stock_descontado: true,
      detalles: [{ id_variante: 8, cantidad: 1 }],
    });

    await service.remove(20, 1);
    expect(mockInventoryService.restoreStockWithManager).toHaveBeenCalledWith(
      mockManager,
      8,
      1,
    );
    expect(mockManager.remove).toHaveBeenCalled();
    expect(mockSystemLogsService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        usuario_id: 1,
        accion: 'ORDER_DELETED',
        detalles: expect.objectContaining({ stock_restaurado: true }),
      }),
    );
  });
});
