import {
  Injectable,
  Logger,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import axios from 'axios';
import { SalesService } from '../sales/sales.service';
import {
  getPrimaryFrontendUrl,
  isFrontendUrlReady,
} from '../common/utils/frontend-url.util';
import { FacturasService } from '../facturas/facturas.service';
import { Sale } from '../sales/sale.entity';
import {
  assertPayableOrderStatus,
  PAID_FLOW_STATUSES,
  OrderStatus,
} from '../sales/sales-state-machine.helper';

@Injectable()
export class PayphoneService {
  private readonly logger = new Logger(PayphoneService.name);
  private readonly baseUrl =
    process.env.PAYPHONE_BASE_URL || 'https://pay.payphonetodoesposible.com';
  private readonly token = process.env.PAYPHONE_TOKEN || '';
  private readonly storeId = process.env.PAYPHONE_STORE_ID || 'demo_store';

  constructor(
    private readonly salesService: SalesService,
    private readonly facturasService: FacturasService,
  ) {}

  /** El modo demo aprueba pedidos sin cobrar: exige activarlo explícitamente. */
  private isSandboxDemo(): boolean {
    return (
      this.token === 'sandbox_demo' &&
      process.env.PAYPHONE_DEMO_ENABLED === 'true'
    );
  }

  private assertConfigured(): void {
    if (this.isSandboxDemo()) return;
    if (!this.token || this.token === 'sandbox_demo') {
      throw new ServiceUnavailableException(
        'Payphone no está configurado en el servidor',
      );
    }
  }

  /** Sin una URL pública el cliente pagaría y su pedido no se confirmaría. */
  private getReturnUrl(): string {
    if (!isFrontendUrlReady()) {
      this.logger.error('FRONTEND_URL no tiene la dirección pública');
      throw new ServiceUnavailableException(
        'El pago con Payphone no está disponible por ahora',
      );
    }
    return getPrimaryFrontendUrl();
  }

  private async resolveSale(
    id_venta?: number,
    codigo_orden?: string,
    requester?: { userId: number; rol: string },
  ): Promise<Sale> {
    const sale = id_venta
      ? await this.salesService.findOne(id_venta)
      : codigo_orden
        ? await this.salesService.findByOrderCode(codigo_orden)
        : null;
    if (!sale) {
      throw new NotFoundException('Pedido no encontrado para Payphone');
    }
    if (requester) {
      const isStaff = requester.rol === 'admin' || requester.rol === 'empleado';
      if (!isStaff && Number(sale.id_usuario) !== Number(requester.userId)) {
        throw new ForbiddenException(
          'No tienes permiso para generar un pago sobre este pedido',
        );
      }
    }
    return sale;
  }

  private toCentsPayload(sale: Sale) {
    const taxableBase = Math.max(
      Number(sale.subtotal) - Number(sale.descuento),
      0,
    );
    const amountWithTax = Math.round(taxableBase * 100);
    const tax = Math.round(Number(sale.impuesto_iva) * 100);
    const amountWithoutTax = Math.round(Number(sale.costo_envio) * 100);
    const amount = amountWithTax + tax + amountWithoutTax;

    return {
      amount,
      amountWithoutTax,
      amountWithTax,
      tax,
      currency: 'USD',
      clientTransactionId: sale.codigo_orden,
      storeId: this.storeId,
      reference: `Pedido ${sale.codigo_orden} - JModulares`,
    };
  }

  async prepareButton(
    id_venta?: number,
    codigo_orden?: string,
    requester?: { userId: number; rol: string },
  ) {
    this.assertConfigured();
    const sale = await this.resolveSale(id_venta, codigo_orden, requester);
    assertPayableOrderStatus(sale.estado);
    const frontendUrl = this.getReturnUrl();
    const payload = this.toCentsPayload(sale);

    return {
      mode: this.isSandboxDemo() ? 'sandbox_demo' : 'live',
      saleId: sale.id_venta,
      codigo_orden: sale.codigo_orden,
      payphoneConfig: {
        ...payload,
        responseUrl: `${frontendUrl}/pago/respuesta`,
      },
      demoCheckoutUrl: `${frontendUrl}/pago/respuesta?id=999001&clientTransactionId=${sale.codigo_orden}&demo=true`,
    };
  }

  async createPaymentLink(
    id_venta?: number,
    codigo_orden?: string,
    requester?: { userId: number; rol: string },
  ) {
    this.assertConfigured();
    const sale = await this.resolveSale(id_venta, codigo_orden, requester);
    assertPayableOrderStatus(sale.estado);
    const frontendUrl = this.getReturnUrl();
    const payload = this.toCentsPayload(sale);

    if (this.isSandboxDemo()) {
      const paymentUrl = `${frontendUrl}/pago/respuesta?id=999001&clientTransactionId=${sale.codigo_orden}&demo=true`;
      await this.salesService.update(sale.id_venta, {
        payphone_payment_url: paymentUrl,
      });
      return {
        mode: 'sandbox_demo',
        codigo_orden: sale.codigo_orden,
        paymentUrl,
      };
    }

    try {
      const { data } = await axios.post(
        `${this.baseUrl}/api/Links`,
        {
          ...payload,
          oneTime: true,
          expireIn: 24,
          responseUrl: `${frontendUrl}/pago/respuesta`,
          cancellationUrl: `${frontendUrl}/checkout`,
        },
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const paymentUrl = typeof data === 'string' ? data : data?.payWithCard;
      if (paymentUrl) {
        await this.salesService.update(sale.id_venta, {
          payphone_payment_url: paymentUrl,
        });
      }

      return {
        mode: 'live',
        codigo_orden: sale.codigo_orden,
        paymentUrl,
      };
    } catch (error) {
      this.logger.error(
        'Error creating Payphone link',
        error.response?.data || error.message,
      );
      throw new BadRequestException(
        'No se pudo generar el link de pago con Payphone',
      );
    }
  }

  async confirmTransaction(id: number, clientTxId: string, demo?: string) {
    this.assertConfigured();
    const existing = await this.salesService.findByOrderCode(clientTxId);
    if (
      existing &&
      PAID_FLOW_STATUSES.includes(existing.estado as OrderStatus)
    ) {
      return {
        approved: true,
        status: 'Approved',
        saleId: existing.id_venta,
        codigo_orden: existing.codigo_orden,
        total: Number(existing.total),
        alreadyConfirmed: true,
      };
    }
    if (existing && ['CANCELADO', 'REEMBOLSADO'].includes(existing.estado)) {
      throw new BadRequestException(
        `El pedido ${existing.codigo_orden} está en estado ${existing.estado} y no puede confirmarse como pagado.`,
      );
    }

    let approved = false;
    let status = 'Rejected';
    let transactionId = String(id);

    if (this.isSandboxDemo() && demo === 'true') {
      approved = true;
      status = 'Approved';
      transactionId = `DEMO-${id}`;
    } else {
      try {
        const { data } = await axios.post(
          `${this.baseUrl}/api/button/V2/Confirm`,
          { id, clientTxId },
          {
            headers: {
              Authorization: `Bearer ${this.token}`,
              'Content-Type': 'application/json',
            },
          },
        );
        status = data?.transactionStatus || 'Unknown';
        approved = status === 'Approved' || data?.statusCode === 3;
        transactionId = String(data?.transactionId || id);

        if (approved && existing && data?.amount !== undefined) {
          const expectedCents = this.toCentsPayload(existing).amount;
          if (Math.abs(Number(data.amount) - expectedCents) > 1) {
            this.logger.warn(
              `Payphone amount mismatch on ${clientTxId}: expected ${expectedCents}, got ${data.amount}`,
            );
            throw new BadRequestException(
              'El monto confirmado por Payphone no coincide con el pedido',
            );
          }
        }
      } catch (error) {
        if (error instanceof BadRequestException) throw error;
        this.logger.error(
          'Error confirming Payphone transaction',
          error.response?.data || error.message,
        );
        throw new BadRequestException(
          'Error verificando la transacción con Payphone',
        );
      }
    }

    if (!approved) {
      return { approved: false, status, codigo_orden: clientTxId };
    }

    const sale = await this.salesService.markAsPaidByOrderCode(
      clientTxId,
      transactionId,
    );
    const pdfFile = await this.facturasService
      .generateFactura(sale.id_venta)
      .catch(() => null);

    return {
      approved: true,
      status,
      saleId: sale.id_venta,
      codigo_orden: sale.codigo_orden,
      total: Number(sale.total),
      pdfFile,
    };
  }
}
