import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { SalesController } from '../sales.controller';
import { SalesService } from '../sales.service';
import { SalesTrackingService } from '../sales-tracking.service';

describe('SalesController', () => {
  let controller: SalesController;
  const mockSalesService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByUser: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  const mockTrackingService = { trackOrderForUser: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SalesController],
      providers: [
        { provide: SalesService, useValue: mockSalesService },
        { provide: SalesTrackingService, useValue: mockTrackingService },
      ],
    }).compile();

    controller = module.get<SalesController>(SalesController);
    jest.clearAllMocks();
  });

  it('debería rastrear únicamente pedidos del usuario autenticado', async () => {
    mockTrackingService.trackOrderForUser.mockResolvedValue({
      codigo_orden: 'JM-2026-100001',
      estado: 'PAGADO',
    });
    const res = await controller.trackOrder('JM-2026-100001', {
      user: { userId: 7, rol: 'cliente' },
    });
    expect(mockTrackingService.trackOrderForUser).toHaveBeenCalledWith(
      'JM-2026-100001',
      7,
      'cliente',
    );
    expect(res.data.estado).toBe('PAGADO');
  });

  it('debería crear pedido vinculado al usuario autenticado', async () => {
    mockSalesService.create.mockResolvedValue({ id_venta: 1, id_usuario: 7 });
    const res = await controller.create({} as any, {
      user: { userId: 7, rol: 'cliente' },
    });
    expect(mockSalesService.create).toHaveBeenCalledWith({}, 7);
    expect(res.success).toBe(true);
  });

  it('debería rechazar ver un pedido de otro usuario si no es staff', async () => {
    mockSalesService.findOne.mockResolvedValue({
      id_venta: 10,
      id_usuario: 99,
    });
    await expect(
      controller.findOne(10, { user: { userId: 7, rol: 'cliente' } }),
    ).rejects.toThrow(ForbiddenException);
  });
});
