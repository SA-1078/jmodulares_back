import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StatsController } from './stats.controller';
import { StatsService } from './stats.service';
import { User } from '../users/user.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/category.entity';
import { Sale } from '../sales/sale.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Product, Category, Sale])],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
