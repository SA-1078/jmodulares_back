import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Sale } from '../sales/sale.entity';
import { MailService } from '../mail/mail.service';
import { StoreConfigService } from '../store-config/store-config.service';
import { writeOrderReceiptPdf } from './factura-pdf.builder';

@Injectable()
export class FacturasService {
  constructor(
    @InjectRepository(Sale)
    private salesRepository: Repository<Sale>,
    private mailService: MailService,
    private storeConfigService: StoreConfigService,
  ) {}

  private getFacturasDir(): string {
    return process.env.VERCEL === '1'
      ? path.join(os.tmpdir(), 'jmodulares-public', 'facturas')
      : path.join(process.cwd(), 'public', 'facturas');
  }

  async generateFactura(saleId: number): Promise<string> {
    const sale = await this.salesRepository.findOne({
      where: { id_venta: saleId },
      relations: ['detalles', 'usuario'],
    });
    if (!sale) {
      throw new NotFoundException(`Pedido con ID ${saleId} no encontrado`);
    }

    const config = await this.storeConfigService.getConfig();
    const facturasDir = this.getFacturasDir();
    if (!fs.existsSync(facturasDir)) {
      fs.mkdirSync(facturasDir, { recursive: true });
    }

    const fileName = `comprobante-${sale.codigo_orden}-${Date.now()}.pdf`;
    const filePath = path.join(facturasDir, fileName);

    await writeOrderReceiptPdf(filePath, sale, config);

    const targetEmail = sale.cliente_email || sale.usuario?.email;
    if (targetEmail) {
      await this.mailService
        .sendMail({
          to: targetEmail,
          subject: `Comprobante de Pedido ${sale.codigo_orden} - ${config.nombre_tienda}`,
          message: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h1 style="color: #2C1A14;">¡Gracias por tu pedido en ${config.nombre_tienda}!</h1>
              <p>Hola <strong>${sale.cliente_nombre}</strong>,</p>
              <p>Adjunto encontrarás el comprobante de tu pedido <strong>${sale.codigo_orden}</strong>.</p>
              <p><strong>Total:</strong> $${Number(sale.total).toFixed(2)} | <strong>Estado:</strong> ${sale.estado}</p>
            </div>
          `,
          attachments: [
            {
              filename: `comprobante-${sale.codigo_orden}.pdf`,
              path: filePath,
            },
          ],
        })
        .catch(() => {});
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

  getFacturaPath(fileName: string): string {
    return path.join(this.getFacturasDir(), fileName);
  }
}
