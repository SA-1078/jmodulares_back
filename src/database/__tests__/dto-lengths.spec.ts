import { getMetadataStorage } from 'class-validator';
import { getMetadataArgsStorage } from 'typeorm';
import { RegisterDto } from '../../auth/dto/register.dto';
import { UpdateProfileDto } from '../../auth/dto/profile-password.dto';
import { Category } from '../../categories/category.entity';
import { CreateCategoryDto } from '../../categories/dto/create-category.dto';
import { CreateCommentDto } from '../../comments/dto/create-comment.dto';
import { Comment } from '../../comments/entities/comment.entity';
import { CreateCouponDto } from '../../coupons/dto/coupon.dto';
import { Coupon } from '../../coupons/entities/coupon.entity';
import { CreateLeadDto } from '../../crm/dto/create-lead.dto';
import { Lead } from '../../crm/lead.entity';
import { CreateFaqDto } from '../../faq/dto/create-faq.dto';
import { Faq } from '../../faq/entities/faq.entity';
import { UpdateInventoryDto } from '../../inventory/dto/update-inventory.dto';
import { CreateProductImageDto } from '../../products/dto/create-product-image.dto';
import { CreateProductVariantDto } from '../../products/dto/create-product-variant.dto';
import { CreateProductDto } from '../../products/dto/create-product.dto';
import { ProductImage } from '../../products/entities/product-image.entity';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { Product } from '../../products/entities/product.entity';
import { CreateSaleDto } from '../../sales/dto/create-sale.dto';
import { UpdateSaleDto } from '../../sales/dto/update-sale.dto';
import { Sale } from '../../sales/sale.entity';
import { CreateShippingZoneDto } from '../../shipping/dto/shipping.dto';
import { ShippingZone } from '../../shipping/entities/shipping-zone.entity';
import { UpdateStoreConfigDto } from '../../store-config/dto/update-store-config.dto';
import { StoreConfig } from '../../store-config/entities/store-config.entity';
import { CreateSystemLogDto } from '../../system-logs/dto/create-system-log.dto';
import { SystemLog } from '../../system-logs/entities/system-log.entity';
import { CreateUserDto } from '../../users/dto/create-user.dto';
import { User } from '../../users/user.entity';

type Constructor = new () => object;

const PAIRS: Array<[Constructor, Constructor]> = [
  [RegisterDto, User],
  [CreateUserDto, User],
  [UpdateProfileDto, User],
  [CreateCategoryDto, Category],
  [CreateCommentDto, Comment],
  [CreateCouponDto, Coupon],
  [CreateLeadDto, Lead],
  [CreateFaqDto, Faq],
  [UpdateInventoryDto, ProductVariant],
  [CreateProductDto, Product],
  [CreateProductVariantDto, ProductVariant],
  [CreateProductImageDto, ProductImage],
  [CreateSaleDto, Sale],
  [UpdateSaleDto, Sale],
  [CreateShippingZoneDto, ShippingZone],
  [UpdateStoreConfigDto, StoreConfig],
  [CreateSystemLogDto, SystemLog],
];

describe('Longitudes de los DTO', () => {
  it.each(PAIRS.map(([dto, entity]) => [dto.name, dto, entity] as const))(
    '%s respeta el tamaño de las columnas',
    (_name, dto, entity) => {
      const rules = getMetadataStorage().getTargetValidationMetadatas(
        dto,
        '',
        false,
        false,
      );
      const problems = getMetadataArgsStorage()
        .columns.filter((column) => column.target === entity)
        .filter((column) => column.options.length)
        .flatMap(({ propertyName, options }) => {
          const own = rules.filter((r) => r.propertyName === propertyName);
          const max = own.find((r) => r.name === 'maxLength')?.constraints[0];
          const bounded = own.some((r) => r.name === 'isIn');
          return own.length === 0 || bounded || max <= Number(options.length)
            ? []
            : [`${propertyName}: máximo ${options.length}, DTO ${max}`];
        });
      expect(problems).toEqual([]);
    },
  );
});
