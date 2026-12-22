import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ProductVariant } from '../products/entities/product-variant.entity';
import { InventoryService } from '../inventory/inventory.service';
import { CreateSaleDto } from './dto/create-sale.dto';
import { SaleDetail } from './sale-detail.entity';
import { resolveUnitPrice } from './sales-pricing.helper';

/** Valida cada línea, reserva su stock y calcula subtotal y peso del pedido. */
export async function prepareSaleDetails(
  manager: EntityManager,
  inventoryService: InventoryService,
  detalles: CreateSaleDto['detalles'],
  shouldDeductStock: boolean,
) {
  let subtotal = 0;
  let totalWeightKg = 0;
  const preparedDetails: Partial<SaleDetail>[] = [];

  // Orden fijo: evita que dos compras con los mismos productos se bloqueen
  const items = [...detalles].sort((a, b) => a.id_variante - b.id_variante);
  for (const item of items) {
    if (!Number.isInteger(item.cantidad) || item.cantidad < 1) {
      throw new BadRequestException(
        'La cantidad de cada producto debe ser un entero mayor a 0',
      );
    }
    const variant = shouldDeductStock
      ? await inventoryService.reduceStockWithManager(
          manager,
          item.id_variante,
          item.cantidad,
        )
      : await manager.findOne(ProductVariant, {
          where: { id_variante: item.id_variante },
          relations: ['producto'],
        });

    if (!variant) {
      throw new NotFoundException(
        `Variante #${item.id_variante} no encontrada`,
      );
    }

    if (!variant.producto || variant.activo === false) {
      throw new BadRequestException(
        `El producto con SKU ${variant.sku} ya no está disponible`,
      );
    }

    const unitPrice = resolveUnitPrice(variant, item.cantidad);
    const lineSubtotal = Number((unitPrice * item.cantidad).toFixed(2));
    subtotal += lineSubtotal;
    totalWeightKg +=
      Number(variant.producto?.peso_envio_kg || 8) * item.cantidad;

    preparedDetails.push({
      id_producto: variant.id_producto,
      id_variante: variant.id_variante,
      nombre_producto: variant.producto?.nombre || 'Silla JModulares',
      sku_variante: variant.sku,
      color_seleccionado: variant.color_nombre,
      cantidad: item.cantidad,
      precio_unitario: unitPrice,
      subtotal: lineSubtotal,
    });
  }

  return { subtotal, totalWeightKg, preparedDetails };
}
