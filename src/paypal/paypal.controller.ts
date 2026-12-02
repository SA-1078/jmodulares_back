import {
  Controller,
  Post,
  Body,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PayPalService } from './paypal.service';
import { SalesService } from '../sales/sales.service';
import { CreateSaleDto } from '../sales/dto/create-sale.dto';

@ApiTags('PayPal')
@Controller('paypal')
export class PayPalController {
  private readonly logger = new Logger(PayPalController.name);

  constructor(
    private readonly payPalService: PayPalService,
    private readonly salesService: SalesService,
  ) {}

  @Post('create-order')
  async createOrder(
    @Body()
    body: {
      saleData: CreateSaleDto;
      returnUrl: string;
      cancelUrl: string;
    },
  ) {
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
      );

      return {
        saleId: sale.id_venta,
        codigo_orden: sale.codigo_orden,
        paypalOrderId: orderId,
        approvalUrl,
      };
    } catch (error) {
      this.logger.error('Error initiating PayPal flow', error);
      throw new BadRequestException('Failed to initiate payment flow');
    }
  }

  @Post('capture-order')
  async captureOrder(
    @Body() body: { paypalOrderId: string; internalSaleId: number },
  ) {
    try {
      const { paypalOrderId, internalSaleId } = body;
      const captureData = await this.payPalService.captureOrder(paypalOrderId);

      if (captureData.status === 'COMPLETED') {
        await this.salesService.update(internalSaleId, { estado: 'PAGADO' });
        return { success: true, status: 'COMPLETED', saleId: internalSaleId };
      }
      return { success: false, status: captureData.status };
    } catch (error) {
      this.logger.error('Error capturing PayPal payment', error);
      throw new BadRequestException('Failed to capture payment');
    }
  }
}
