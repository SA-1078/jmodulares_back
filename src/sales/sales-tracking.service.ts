import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sale } from './sale.entity';

@Injectable()
export class SalesTrackingService {
  constructor(
    @InjectRepository(Sale)
    private readonly saleRepository: Repository<Sale>,
  ) {}

  async trackOrderForUser(codigoOrden: string, userId: number, rol: string) {
    if (!codigoOrden?.trim()) {
      throw new BadRequestException('El código de orden es obligatorio');
    }

    const sale = await this.saleRepository.findOne({
      where: { codigo_orden: codigoOrden.trim().toUpperCase() },
      relations: ['detalles'],
    });

    const isStaff = rol === 'admin' || rol === 'empleado';
    if (!sale || (!isStaff && Number(sale.id_usuario) !== Number(userId))) {
      throw new NotFoundException(
        'No encontramos un pedido con ese código en tu cuenta',
      );
    }

    return {
      id_venta: sale.id_venta,
      codigo_orden: sale.codigo_orden,
      estado: sale.estado,
      fecha_venta: sale.fecha_venta,
      tipo_entrega: sale.tipo_entrega,
      ciudad: sale.ciudad,
      provincia: sale.provincia,
      metodo_pago: sale.metodo_pago,
      subtotal: Number(sale.subtotal),
      descuento: Number(sale.descuento),
      costo_envio: Number(sale.costo_envio),
      impuesto_iva: Number(sale.impuesto_iva),
      total: Number(sale.total),
      detalles: sale.detalles,
    };
  }
}
