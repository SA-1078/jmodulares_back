import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/category.entity';
import { Sale } from '../sales/sale.entity';

@Injectable()
export class StatsService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    @InjectRepository(Category)
    private categoryRepository: Repository<Category>,
    @InjectRepository(Sale)
    private saleRepository: Repository<Sale>,
  ) {}

  async getPublicStats() {
    const [totalProducts, totalCategories, totalSales, totalClients] =
      await Promise.all([
        this.productRepository.count(),
        this.categoryRepository.count(),
        this.saleRepository.count(),
        this.userRepository.count({ where: { rol: 'cliente' } }),
      ]);

    return {
      totalProducts,
      totalCategories,
      totalSales,
      totalClients,
    };
  }
}
