import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShippingZone } from './entities/shipping-zone.entity';
import { ShippingService } from './shipping.service';
import { ShippingController } from './shipping.controller';
import { StoreConfigModule } from '../store-config/store-config.module';

@Module({
  imports: [TypeOrmModule.forFeature([ShippingZone]), StoreConfigModule],
  controllers: [ShippingController],
  providers: [ShippingService],
  exports: [ShippingService],
})
export class ShippingModule {}
