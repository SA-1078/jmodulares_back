import { Injectable } from '@nestjs/common';
import { SalesService } from '../sales/sales.service';
import { StoreConfigService } from '../store-config/store-config.service';
import { CreateSaleDto } from '../sales/dto/create-sale.dto';

@Injectable()
export class WhatsappService {
  constructor(
    private readonly salesService: SalesService,
    private readonly storeConfigService: StoreConfigService,
  ) {}

  async createWhatsappOrder(
    dto: CreateSaleDto,
    authenticatedUserId?: number | null,
  ) {
    const config = await this.storeConfigService.getConfig();
    const order = await this.salesService.create(
      {
        ...dto,
        metodo_pago: 'WHATSAPP',
        estado: 'POR_COORDINAR_WHATSAPP',
      },
      authenticatedUserId,
    );

    const lines = (order.detalles || []).map(
      (item) =>
        `• ${item.cantidad}x ${item.nombre_producto} (${item.color_seleccionado || 'Estándar'} - SKU: ${item.sku_variante || 'N/A'}) — $${Number(item.subtotal).toFixed(2)}`,
    );

    const deliveryLine =
      order.tipo_entrega === 'RETIRO_LOCAL'
        ? 'Retiro en tienda'
        : `Envío a ${order.ciudad || ''}, ${order.provincia || ''} (${order.direccion_entrega || 'por confirmar'})`;

    const message = [
      `Hola *${config.nombre_tienda}*, quiero confirmar mi pedido *${order.codigo_orden}*:`,
      '',
      ...lines,
      '',
      `Subtotal: $${Number(order.subtotal).toFixed(2)}`,
      Number(order.descuento) > 0
        ? `Descuento: -$${Number(order.descuento).toFixed(2)}`
        : null,
      `IVA (${Number(config.iva_porcentaje ?? 15)}%): $${Number(order.impuesto_iva).toFixed(2)}`,
      `Envío: $${Number(order.costo_envio).toFixed(2)}`,
      `*TOTAL: $${Number(order.total).toFixed(2)}*`,
      '',
      `Cliente: ${order.cliente_nombre}`,
      `Entrega: ${deliveryLine}`,
      order.notas_pedido ? `Notas: ${order.notas_pedido}` : null,
    ]
      .filter((line): line is string => line !== null)
      .join('\n');

    const cleanPhone = (
      config.whatsapp_numero ||
      process.env.WHATSAPP_NUMBER ||
      ''
    ).replace(/\D/g, '');
    const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;

    return { order, whatsappUrl, message };
  }
}
