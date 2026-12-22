import {
  Controller,
  Post,
  Body,
  BadRequestException,
  HttpException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PayPalService } from './paypal.service';
import { SalesService } from '../sales/sales.service';
import {
  assertPayableOrderStatus,
  OrderStatus,
  PAID_FLOW_STATUSES,
} from '../sales/sales-state-machine.helper';
import { CapturePayPalOrderDto, CreatePayPalOrderDto } from './dto/paypal.dto';

@ApiTags('PayPal')
@Controller('paypal')
export class PayPalController {
  private readonly logger = new Logger(PayPalController.name);

  constructor(
    private readonly payPalService: PayPalService,
    private readonly salesService: SalesService,
  ) {}

  @Post('create-order')
  async createOrder(@Body() body: CreatePayPalOrderDto) {
    try {
      const { saleData, returnUrl, cancelUrl } = body;
      const sale = await this.salesService.create({
        ...saleData,
        metodo_pago: 'PAYPAL',
        estado: 'PENDIENTE_PAGO',
      });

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
      if (error instanceof HttpException && error.getStatus() < 500)
        throw error;
      throw new BadRequestException('Failed to initiate payment flow');
    }
  }

  @Post('capture-order')
  async captureOrder(@Body() body: CapturePayPalOrderDto) {
    try {
      const { paypalOrderId, internalSaleId } = body;
      const sale = await this.salesService.findOne(internalSaleId);
      if (!sale) throw new NotFoundException('Pedido no encontrado');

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
