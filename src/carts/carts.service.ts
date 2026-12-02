import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cart, StoredCartItem } from './entities/cart.entity';
import { CreateCartDto } from './dto/create-cart.dto';
import { ProductsService } from '../products/products.service';

@Injectable()
export class CartsService {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    private readonly productsService: ProductsService,
  ) {}

  async createOrUpdate(createCartDto: CreateCartDto): Promise<Cart> {
    const { usuario_id, items } = createCartDto;
    const calculatedItems: StoredCartItem[] = [];

    for (const item of items) {
      const variant = await this.productsService.findVariantById(
        item.id_variante,
      );
      const unitPrice = Number(
        variant.precio_variante ??
          variant.producto.precio_oferta ??
          variant.producto.precio_base,
      );
      calculatedItems.push({
        id_producto: variant.id_producto,
        id_variante: variant.id_variante,
        cantidad: item.cantidad,
        precio_unitario: unitPrice,
        subtotal: Number((unitPrice * item.cantidad).toFixed(2)),
      });
    }

    let cart = await this.cartRepository.findOne({ where: { usuario_id } });
    if (cart) {
      cart.items = calculatedItems;
      return this.cartRepository.save(cart);
    }

    cart = this.cartRepository.create({
      usuario_id,
      items: calculatedItems,
    });
    return this.cartRepository.save(cart);
  }

  async findByUser(userId: number): Promise<Cart | null> {
    return this.cartRepository.findOne({ where: { usuario_id: userId } });
  }

  async delete(userId: number): Promise<void> {
    await this.cartRepository.delete({ usuario_id: userId });
  }
}
