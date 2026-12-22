import { Test, TestingModule } from '@nestjs/testing';
import { ServiceUnavailableException } from '@nestjs/common';
import { PayphoneService } from '../payphone.service';
import { SalesService } from '../../sales/sales.service';
import { FacturasService } from '../../facturas/facturas.service';

describe('PayphoneService', () => {
  let service: PayphoneService;

  const mockSale = {
    id_venta: 1,
    codigo_orden: 'JM-2026-123456',
    subtotal: 200,
    descuento: 0,
    impuesto_iva: 30,
    costo_envio: 10,
    total: 240,
    estado: 'PENDIENTE_PAGO',
  };

  const mockSalesService = {
    findOne: jest.fn(),
    findByOrderCode: jest.fn(),
    update: jest.fn(),
    markAsPaidByOrderCode: jest.fn(),
  };

  const mockFacturasService = {
    generateFactura: jest.fn().mockResolvedValue('comprobante.pdf'),
  };

  beforeEach(async () => {
    process.env.PAYPHONE_TOKEN = 'sandbox_demo';
    process.env.PAYPHONE_DEMO_ENABLED = 'true';
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PayphoneService,
        { provide: SalesService, useValue: mockSalesService },
        { provide: FacturasService, useValue: mockFacturasService },
      ],
    }).compile();

    service = module.get<PayphoneService>(PayphoneService);
    jest.clearAllMocks();
  });

  it('debería preparar montos en centavos con IVA y envío', async () => {
    mockSalesService.findOne.mockResolvedValue(mockSale);
    const res = await service.prepareButton(1);
    expect(res.payphoneConfig.amount).toBe(24000);
    expect(res.payphoneConfig.amountWithTax).toBe(20000);
    expect(res.payphoneConfig.tax).toBe(3000);
    expect(res.payphoneConfig.amountWithoutTax).toBe(1000);
  });

  it('debería aprobar transacción en modo sandbox_demo y marcar pedido pagado', async () => {
    mockSalesService.markAsPaidByOrderCode.mockResolvedValue({
      ...mockSale,
      estado: 'PAGADO',
    });
    const res = await service.confirmTransaction(
      999001,
      'JM-2026-123456',
      'true',
    );
    expect(res.approved).toBe(true);
    expect(mockSalesService.markAsPaidByOrderCode).toHaveBeenCalledWith(
      'JM-2026-123456',
      'DEMO-999001',
    );
    expect(mockFacturasService.generateFactura).toHaveBeenCalledWith(1);
  });

  it('no debería aprobar pagos demo si el modo demo no está activado', async () => {
    delete process.env.PAYPHONE_DEMO_ENABLED;
    await expect(
      service.confirmTransaction(1, 'JM-2026-123456', 'true'),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(mockSalesService.markAsPaidByOrderCode).not.toHaveBeenCalled();
  });

  it('debería ser idempotente si el pedido ya estaba PAGADO', async () => {
    mockSalesService.findByOrderCode.mockResolvedValue({
      ...mockSale,
      estado: 'PAGADO',
    });
    const res = await service.confirmTransaction(
      999001,
      'JM-2026-123456',
      'true',
    );
    expect(res.approved).toBe(true);
    expect(mockSalesService.markAsPaidByOrderCode).not.toHaveBeenCalled();
  });
});
