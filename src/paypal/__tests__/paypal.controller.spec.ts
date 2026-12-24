import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PayPalController } from '../paypal.controller';
import { PayPalOrder, PayPalService } from '../paypal.service';
import { SalesService } from '../../sales/sales.service';

const buildOrder = (
  status: string,
  value = '240.00',
  custom_id = 'JM-2026-1',
): PayPalOrder => {
  const amount = { currency_code: 'USD', value };
  return {
    id: 'PP1',
    status,
    purchase_units: [
      {
        custom_id,
        amount,
        payments:
          status === 'COMPLETED'
            ? { captures: [{ status: 'COMPLETED', amount }] }
            : undefined,
      },
    ],
  };
};

describe('PayPalController (HTTP)', () => {
  let app: INestApplication<App>;
  const sale = {
    id_venta: 7,
    codigo_orden: 'JM-2026-1',
    total: '240.00',
    estado: 'PENDIENTE_PAGO',
    id_usuario: 3,
  };
  const configured = jest.fn();
  let userId: number | null = 3;
  const sales = { create: jest.fn(), findOne: jest.fn(), update: jest.fn() };
  const payPal = new PayPalService();
  const getOrder = jest.spyOn(payPal, 'getOrder');
  const capture = jest.spyOn(payPal, 'captureOrder');
  const createOrder = jest.spyOn(payPal, 'createOrder');

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PayPalController],
      providers: [
        { provide: PayPalService, useValue: payPal },
        { provide: SalesService, useValue: sales },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          if (!userId) throw new UnauthorizedException();
          context.switchToHttp().getRequest().user = { userId, rol: 'cliente' };
          return true;
        },
      })
      .compile();
    payPal.isConfigured = configured;
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    userId = 3;
    configured.mockReturnValue(true);
    sales.update.mockResolvedValue(sale);
    sales.findOne.mockResolvedValue(sale);
    sales.create.mockResolvedValue(sale);
    getOrder.mockResolvedValue(buildOrder('APPROVED'));
    capture.mockResolvedValue(buildOrder('COMPLETED'));
    createOrder.mockResolvedValue({ orderId: 'PP1', approvalUrl: 'url' });
  });

  afterAll(() => app.close());

  const postCapture = () =>
    request(app.getHttpServer())
      .post('/paypal/capture-order')
      .send({ paypalOrderId: 'PP1', internalSaleId: '7' });

  it('marca pagado el pedido vinculado al pago', async () => {
    await postCapture().expect(201);
    expect(sales.update).toHaveBeenCalledWith(7, { estado: 'PAGADO' });
  });

  it.each([
    ['otro pedido', buildOrder('APPROVED', '240.00', 'JM-2026-2')],
    ['otro monto', buildOrder('APPROVED', '1.00')],
  ])('rechaza el pago de %s sin cobrarlo', async (_case, order) => {
    getOrder.mockResolvedValue(order);
    await postCapture().expect(400);
    expect(capture).not.toHaveBeenCalled();
    expect(sales.update).not.toHaveBeenCalled();
  });

  it('no cobra un pedido cancelado', async () => {
    sales.findOne.mockResolvedValue({ ...sale, estado: 'CANCELADO' });
    await postCapture().expect(400);
    expect(capture).not.toHaveBeenCalled();
  });

  it('completa el pedido si el pago ya se había capturado', async () => {
    getOrder.mockResolvedValue(buildOrder('COMPLETED'));
    await postCapture().expect(201);
    expect(capture).not.toHaveBeenCalled();
    expect(sales.update).toHaveBeenCalledWith(7, { estado: 'PAGADO' });
  });

  it('no cobra el pedido de otro cliente', async () => {
    userId = 4;
    await postCapture().expect(403);
    expect(capture).not.toHaveBeenCalled();
  });

  const postCreate = (cantidad: number) =>
    request(app.getHttpServer())
      .post('/paypal/create-order')
      .send({
        saleData: {
          cliente_nombre: 'Ana',
          cliente_email: 'ana@test.com',
          cliente_telefono: '0999999999',
          tipo_entrega: 'RETIRO_LOCAL',
          detalles: [{ id_variante: 1, cantidad }],
        },
        returnUrl: 'http://localhost/ok',
        cancelUrl: 'http://localhost/no',
      });

  it('no reserva stock sin sesión ni con PayPal sin configurar', async () => {
    configured.mockReturnValue(false);
    await postCreate(1).expect(503);
    userId = null;
    await postCreate(1).expect(401);
    expect(sales.create).not.toHaveBeenCalled();
  });

  it('cancela el pedido si PayPal no responde', async () => {
    createOrder.mockRejectedValue(new Error('sin conexión'));
    await postCreate(1).expect(400);
    expect(sales.update).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ estado: 'CANCELADO' }),
    );
  });

  it('valida las cantidades y vincula el pago al pedido', async () => {
    await postCreate(-50).expect(400);
    expect(sales.create).not.toHaveBeenCalled();
    await postCreate(2).expect(201);
    expect(createOrder).toHaveBeenCalledWith(
      240,
      'http://localhost/ok?internalSaleId=7',
      'http://localhost/no',
      'JM-2026-1',
    );
  });
});
