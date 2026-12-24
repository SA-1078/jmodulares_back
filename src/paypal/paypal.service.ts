import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import axios from 'axios';
import { Sale } from '../sales/sale.entity';

interface PayPalAmount {
  currency_code?: string;
  value?: string;
}

export interface PayPalOrder {
  id?: string;
  status?: string;
  purchase_units?: Array<{
    custom_id?: string;
    amount?: PayPalAmount;
    payments?: { captures?: Array<{ status?: string; amount?: PayPalAmount }> };
  }>;
}

function matchesTotal(amount: PayPalAmount | undefined, sale: Sale): boolean {
  return (
    amount?.currency_code === 'USD' &&
    Math.round(Number(amount.value) * 100) ===
      Math.round(Number(sale.total) * 100)
  );
}

@Injectable()
export class PayPalService {
  private readonly logger = new Logger(PayPalService.name);
  private readonly baseUrl =
    process.env.PAYPAL_BASE_URL || 'https://api-m.sandbox.paypal.com';
  private readonly clientId = process.env.PAYPAL_CLIENT_ID;
  private readonly clientSecret = process.env.PAYPAL_CLIENT_SECRET;

  isConfigured(): boolean {
    return Boolean(this.clientId && this.clientSecret);
  }

  async getAccessToken(): Promise<string> {
    try {
      const auth = Buffer.from(
        `${this.clientId}:${this.clientSecret}`,
      ).toString('base64');
      const response = await axios.post(
        `${this.baseUrl}/v1/oauth2/token`,
        'grant_type=client_credentials',
        {
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      );
      return response.data.access_token;
    } catch (error) {
      this.logger.error(
        'Error getting PayPal access token',
        error.response?.data || error.message,
      );
      throw new InternalServerErrorException(
        'Could not authenticate with PayPal',
      );
    }
  }

  async createOrder(
    amount: number,
    returnUrl: string,
    cancelUrl: string,
    codigoOrden: string,
  ): Promise<{ orderId: string; approvalUrl: string }> {
    const accessToken = await this.getAccessToken();

    try {
      const response = await axios.post(
        `${this.baseUrl}/v2/checkout/orders`,
        {
          intent: 'CAPTURE',
          purchase_units: [
            {
              // Vincula el pago con el pedido; se verifica antes de capturar
              custom_id: codigoOrden,
              amount: {
                currency_code: 'USD',
                value: amount.toFixed(2),
              },
            },
          ],
          application_context: {
            return_url: returnUrl,
            cancel_url: cancelUrl,
            user_action: 'PAY_NOW',
          },
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const orderId = response.data.id;
      const approvalUrl = response.data.links.find(
        (link: any) => link.rel === 'approve',
      ).href;

      return { orderId, approvalUrl };
    } catch (error) {
      this.logger.error(
        'Error creating PayPal order',
        error.response?.data || error.message,
      );
      throw new InternalServerErrorException('Failed to create PayPal order');
    }
  }

  async getOrder(orderId: string): Promise<PayPalOrder> {
    const accessToken = await this.getAccessToken();
    try {
      const response = await axios.get<PayPalOrder>(
        `${this.baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      return response.data;
    } catch (error) {
      this.logger.error(
        'Error retrieving PayPal order',
        error.response?.data || error.message,
      );
      throw new InternalServerErrorException('Failed to retrieve PayPal order');
    }
  }

  /** Evita usar el pago de otro pedido, o de otro monto, para este pedido. */
  assertOrderMatchesSale(order: PayPalOrder, sale: Sale): void {
    const units = order.purchase_units ?? [];
    if (
      units.length !== 1 ||
      units[0].custom_id !== sale.codigo_orden ||
      !matchesTotal(units[0].amount, sale)
    ) {
      this.logger.warn(
        `PayPal order ${order.id} does not match sale ${sale.codigo_orden}`,
      );
      throw new BadRequestException(
        'El pago de PayPal no coincide con el pedido',
      );
    }
  }

  isFullyCaptured(order: PayPalOrder, sale: Sale): boolean {
    const capture = order.purchase_units?.[0]?.payments?.captures?.[0];
    return (
      order.status === 'COMPLETED' &&
      capture?.status === 'COMPLETED' &&
      matchesTotal(capture.amount, sale)
    );
  }

  async captureOrder(orderId: string): Promise<PayPalOrder> {
    const accessToken = await this.getAccessToken();

    try {
      const response = await axios.post(
        `${this.baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
        {},
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        },
      );

      return response.data;
    } catch (error) {
      this.logger.error(
        'Error capturing PayPal order',
        error.response?.data || error.message,
      );
      throw new InternalServerErrorException('Failed to capture PayPal order');
    }
  }
}
