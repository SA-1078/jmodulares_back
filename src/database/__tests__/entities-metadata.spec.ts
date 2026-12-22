import { DataSource } from 'typeorm';
import { User } from '../../users/user.entity';
import { Category } from '../../categories/category.entity';
import { Product } from '../../products/entities/product.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { ProductImage } from '../../products/entities/product-image.entity';
import { Sale } from '../../sales/sale.entity';
import { SaleDetail } from '../../sales/sale-detail.entity';
import { Lead } from '../../crm/lead.entity';
import { Faq } from '../../faq/entities/faq.entity';
import { Cart } from '../../carts/entities/cart.entity';
import { Comment } from '../../comments/entities/comment.entity';
import { ViewHistory } from '../../view-history/entities/view-history.entity';
import { SystemLog } from '../../system-logs/entities/system-log.entity';
import { ShippingZone } from '../../shipping/entities/shipping-zone.entity';
import { Coupon } from '../../coupons/entities/coupon.entity';
import { PasswordReset } from '../../auth/entities/password-reset.entity';
import { StoreConfig } from '../../store-config/entities/store-config.entity';

describe('TypeORM PostgreSQL Entity Metadata Validation', () => {
  it('debería construir y validar metadatos PostgreSQL de todas las 17 entidades sin errores de tipo', async () => {
    const entities = [
      User,
      Category,
      Product,
      ProductVariant,
      ProductImage,
      Sale,
      SaleDetail,
      Lead,
      Faq,
      Cart,
      Comment,
      ViewHistory,
      SystemLog,
      ShippingZone,
      Coupon,
      StoreConfig,
      PasswordReset,
    ];

    const dataSource = new DataSource({
      type: 'postgres',
      entities,
    });

    await expect(dataSource.buildMetadatas()).resolves.toBeUndefined();
    expect(dataSource.entityMetadatas).toHaveLength(entities.length);

    for (const meta of dataSource.entityMetadatas) {
      for (const col of meta.columns) {
        expect(col.type).not.toBe(Object);
      }
    }
  });
});
