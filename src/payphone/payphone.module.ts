import { Module } from '@nestjs/common';
import { PayphoneService } from './payphone.service';
import { PayphoneController } from './payphone.controller';
import { SalesModule } from '../sales/sales.module';
import { FacturasModule } from '../facturas/facturas.module';

@Module({
  imports: [SalesModule, FacturasModule],
  controllers: [PayphoneController],
  providers: [PayphoneService],
  exports: [PayphoneService],
})
export class PayphoneModule {}
