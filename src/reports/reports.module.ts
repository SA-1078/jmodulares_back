import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { SalesModule } from '../sales/sales.module';
import { InventoryModule } from '../inventory/inventory.module';
import { UsersModule } from '../users/users.module';
import { Sale } from '../sales/sale.entity';
import { SaleDetail } from '../sales/sale-detail.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Sale, SaleDetail]),
    SalesModule,
    InventoryModule,
    UsersModule,
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
