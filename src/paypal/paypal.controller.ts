import {
  Controller,
  Post,
  Body,
  BadRequestException,
  HttpException,
  Logger,
  NotFoundException,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  assertOwnerOrStaff,
  type AuthRequest,
  getAuthUserId,
} from '../auth/auth-user.util';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PayPalService } from './paypal.service';
import { SalesService } from '../sales/sales.service';
import {
  assertPayableOrderStatus,
  OrderStatus,
  PAID_FLOW_STATUSES,
} from '../sales/sales-state-machine.helper';
import { CapturePayPalOrderDto, CreatePayPalOrderDto } from './dto/paypal.dto';

@ApiTags('PayPal')
@UseGuards(JwtAuthGuard)
@Controller('paypal')
export class PayPalController {
  private readonly logger = new Logger(PayPalController.name);

  constructor(
    private readonly payPalService: PayPalService,
    private readonly salesService: SalesService,
  ) {}

  @Post('create-order')
  async createOrder(
    @Body() body: CreatePayPalOrderDto,
    @Req() req: AuthRequest,
  ) {
    // Antes de crear el pedido: reserva stock aunque luego no se pueda cobrar
    if (!this.payPalService.isConfigured()) {
      throw new ServiceUnavailableException('PayPal no está disponible');
    }
    let pendingSaleId: number | null = null;
    try {
      const { saleData, returnUrl, cancelUrl } = body;
      const sale = await this.salesService.create(
        { ...saleData, metodo_pago: 'PAYPAL', estado: 'PENDIENTE_PAGO' },
        getAuthUserId(req),
      );
      pendingSaleId = sale.id_venta;

      const { orderId, approvalUrl } = await this.payPalService.createOrder(
        Number(sale.total),
        `${returnUrl}?internalSaleId=${sale.id_venta}`,
        cancelUrl,
        sale.codigo_orden,
      );

      return {
        saleId: sale.id_venta,
        codigo_orden: sale.codigo_orden,
        paypalOrderId: orderId,
        approvalUrl,
      };
    } catch (error) {
      this.logger.error('Error initiating PayPal flow', error);
      if (pendingSaleId) await this.releaseOrder(pendingSaleId);
      if (error instanceof HttpException && error.getStatus() < 500)
        throw error;
      throw new BadRequestException('Failed to initiate payment flow');
    }
  }

  /** Devuelve el stock de un pedido cuyo pago no se pudo iniciar. */
  private async releaseOrder(saleId: number): Promise<void> {
    await this.salesService
      .update(saleId, {
        estado: 'CANCELADO',
        motivo_cambio: 'No se pudo iniciar el pago con PayPal',
      })
      .catch((err) =>
        this.logger.error(`No se liberó el pedido #${saleId}`, err.stack),
      );
  }

  @Post('capture-order')
  async captureOrder(
    @Body() body: CapturePayPalOrderDto,
    @Req() req: AuthRequest,
  ) {
    try {
      const { paypalOrderId, internalSaleId } = body;
      const sale = await this.salesService.findOne(internalSaleId);
      if (!sale) throw new NotFoundException('Pedido no encontrado');
      assertOwnerOrStaff(req, Number(sale.id_usuario));

      const order = await this.payPalService.getOrder(paypalOrderId);
      this.payPalService.assertOrderMatchesSale(order, sale);

      const alreadyPaid = PAID_FLOW_STATUSES.includes(
        sale.estado as OrderStatus,
      );
      if (alreadyPaid && this.payPalService.isFullyCaptured(order, sale)) {
        return { success: true, status: 'COMPLETED', saleId: internalSaleId };
      }
      // Antes de cobrar: no capturar pagos de pedidos pagados o cancelados
      assertPayableOrderStatus(sale.estado);

      // Si ya se capturó pero falló la actualización del pedido, solo se completa
      const captureData =
        order.status === 'COMPLETED'
          ? order
          : await this.payPalService.captureOrder(paypalOrderId);

      if (this.payPalService.isFullyCaptured(captureData, sale)) {
        await this.salesService.update(internalSaleId, { estado: 'PAGADO' });
        return { success: true, status: 'COMPLETED', saleId: internalSaleId };
      }
      return { success: false, status: captureData.status };
    } catch (error) {
      this.logger.error('Error capturing PayPal payment', error);
      if (error instanceof HttpException && error.getStatus() < 500)
        throw error;
      throw new BadRequestException('Failed to capture payment');
    }
  }
}
