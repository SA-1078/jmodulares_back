import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SalesService } from './sales.service';
import { SalesTrackingService } from './sales-tracking.service';
import { SalesController } from './sales.controller';
import { Sale } from './sale.entity';
import { SaleDetail } from './sale-detail.entity';
import { SystemLogsModule } from '../system-logs/system-logs.module';
import { InventoryModule } from '../inventory/inventory.module';
import { MailModule } from '../mail/mail.module';
import { ShippingModule } from '../shipping/shipping.module';
import { CouponsModule } from '../coupons/coupons.module';
import { StoreConfigModule } from '../store-config/store-config.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Sale, SaleDetail]),
    SystemLogsModule,
    InventoryModule,
    MailModule,
    ShippingModule,
    CouponsModule,
    StoreConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET') || 'secretKey',
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [SalesController],
  providers: [SalesService, SalesTrackingService],
  exports: [SalesService, SalesTrackingService],
})
export class SalesModule {}
