import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sale } from '../sales/sale.entity';
import { MailService } from '../mail/mail.service';
import { StoreConfigService } from '../store-config/store-config.service';
import { escapeHtml } from '../common/utils/html.util';
import { buildOrderReceiptPdf } from './factura-pdf.builder';

@Injectable()
export class FacturasService {
  private readonly logger = new Logger(FacturasService.name);

  constructor(
    @InjectRepository(Sale)
    private salesRepository: Repository<Sale>,
    private mailService: MailService,
    private storeConfigService: StoreConfigService,
  ) {}

  /** El PDF se genera en memoria: contiene datos personales y no debe quedar en disco. */
  private async buildReceipt(saleId: number) {
    const sale = await this.salesRepository.findOne({
      where: { id_venta: saleId },
      relations: ['detalles', 'usuario'],
    });
    if (!sale) {
      throw new NotFoundException(`Pedido con ID ${saleId} no encontrado`);
    }
    const config = await this.storeConfigService.getConfig();
    return { sale, config, pdf: await buildOrderReceiptPdf(sale, config) };
  }

  async getReceiptPdf(saleId: number): Promise<Buffer> {
    return (await this.buildReceipt(saleId)).pdf;
  }

  /** Genera el comprobante y lo envía por correo al cliente. */
  async generateFactura(saleId: number): Promise<string> {
    const { sale, config, pdf } = await this.buildReceipt(saleId);
    const fileName = `comprobante-${sale.codigo_orden}.pdf`;

    const targetEmail = sale.cliente_email || sale.usuario?.email;
    if (targetEmail) {
      await this.mailService
        .sendMail({
          to: targetEmail,
          subject: `Comprobante de Pedido ${sale.codigo_orden} - ${config.nombre_tienda}`,
          message: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h1 style="color: #2C1A14;">¡Gracias por tu pedido en ${escapeHtml(config.nombre_tienda)}!</h1>
              <p>Hola <strong>${escapeHtml(sale.cliente_nombre)}</strong>,</p>
              <p>Adjunto encontrarás el comprobante de tu pedido <strong>${sale.codigo_orden}</strong>.</p>
              <p><strong>Total:</strong> $${Number(sale.total).toFixed(2)} | <strong>Estado:</strong> ${sale.estado}</p>
            </div>
          `,
          attachments: [
            {
              filename: fileName,
              content: pdf,
            },
          ],
        })
        .catch((err) =>
          this.logger.warn(
            `No se envió el comprobante ${sale.codigo_orden}: ${err.message}`,
          ),
        );
    }

    return fileName;
  }

  async assertOrderAccess(
    saleId: number,
    userId: number,
    rol: string,
  ): Promise<void> {
    const sale = await this.salesRepository.findOne({
      where: { id_venta: saleId },
      select: ['id_venta', 'id_usuario'],
    });
    if (!sale) {
      throw new NotFoundException(`Pedido con ID ${saleId} no encontrado`);
    }
    const isStaff = rol === 'admin' || rol === 'empleado';
    if (!isStaff && Number(sale.id_usuario) !== Number(userId)) {
      throw new ForbiddenException(
        'No tienes permiso para acceder al comprobante de este pedido',
      );
    }
  }
}
