import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FacturasController } from './facturas.controller';
import { FacturasService } from './facturas.service';
import { Sale } from '../sales/sale.entity';
import { MailModule } from '../mail/mail.module';
import { StoreConfigModule } from '../store-config/store-config.module';

@Module({
  imports: [TypeOrmModule.forFeature([Sale]), MailModule, StoreConfigModule],
  controllers: [FacturasController],
  providers: [FacturasService],
  exports: [FacturasService],
})
export class FacturasModule {}
