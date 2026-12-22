import { EntityManager } from 'typeorm';
import { Sale } from './sale.entity';
import { CreateSaleDto } from './dto/create-sale.dto';
import { generateOrderCode } from './sales-pricing.helper';

/** Código de orden que todavía no usa ningún pedido. */
export async function buildUniqueOrderCode(
  manager: EntityManager,
): Promise<string> {
  let code = generateOrderCode();
  while (await manager.existsBy(Sale, { codigo_orden: code })) {
    code = generateOrderCode();
  }
  return code;
}

/** Datos del cliente y de la entrega tal como se guardan en el pedido. */
export function buildCustomerAndDelivery(
  dto: CreateSaleDto,
  zone?: { provincia?: string; ciudad?: string } | null,
) {
  return {
    cliente_nombre: dto.cliente_nombre,
    cliente_tipo_id: dto.cliente_tipo_id ?? null,
    cliente_identificacion: dto.cliente_identificacion ?? null,
    cliente_razon_social: dto.cliente_razon_social ?? null,
    cliente_email: dto.cliente_email,
    cliente_telefono: dto.cliente_telefono,
    tipo_entrega: dto.tipo_entrega,
    provincia: dto.provincia ?? zone?.provincia ?? null,
    ciudad: dto.ciudad ?? zone?.ciudad ?? null,
    direccion_entrega: dto.direccion_entrega ?? null,
    referencia_direccion: dto.referencia_direccion ?? null,
    fecha_entrega_preferida: dto.fecha_entrega_preferida ?? null,
    horario_entrega: dto.horario_entrega ?? null,
    notas_pedido: dto.notas_pedido ?? null,
  };
}
