import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { paginate, Pagination } from 'nestjs-typeorm-paginate';
import { Category } from './category.entity';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { QueryDto } from '../common/dto/query.dto';
import { toSlug } from '../common/utils/slug.util';
import { Product } from '../products/entities/product.entity';

export type CategoryWithCount = Category & { totalProductos: number };

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) {}

  private async buildUniqueSlug(
    raw: string,
    excludeId?: number,
  ): Promise<string> {
    const base = toSlug(raw) || 'categoria';
    let candidate = base;
    let counter = 1;
    while (true) {
      const existing = await this.categoryRepository.findOne({
        where: { slug: candidate },
        withDeleted: true,
      });
      if (!existing || existing.id_categoria === excludeId) {
        return candidate;
      }
      counter += 1;
      candidate = `${base}-${counter}`;
    }
  }

  async create(createCategoryDto: CreateCategoryDto): Promise<Category> {
    try {
      const slug = await this.buildUniqueSlug(
        createCategoryDto.slug || createCategoryDto.nombre,
      );
      const category = this.categoryRepository.create({
        ...createCategoryDto,
        slug,
      });
      return await this.categoryRepository.save(category);
    } catch (err) {
      this.logger.error('Error creating category', err.stack);
      throw new InternalServerErrorException('Failed to create category');
    }
  }

  async findAll(queryDto: QueryDto): Promise<Pagination<CategoryWithCount>> {
    try {
      const page = queryDto.page || 1;
      const limit = Math.min(queryDto.limit || 100, 100);
      const query = this.categoryRepository.createQueryBuilder('category');

      if (queryDto.search) {
        query.where('category.nombre ILIKE :search', {
          search: `%${queryDto.search}%`,
        });
      }
      if (queryDto.withDeleted === 'true') {
        query.withDeleted();
      }

      query
        .orderBy('category.orden', 'ASC')
        .addOrderBy('category.id_categoria', 'ASC');

      const result = await paginate<Category>(query, { page, limit });

      const countsRaw = await this.categoryRepository.manager
        .createQueryBuilder(Product, 'product')
        .select('product.id_categoria', 'id_categoria')
        .addSelect('COUNT(product.id_producto)', 'total')
        .where('product.deletedAt IS NULL')
        .groupBy('product.id_categoria')
        .getRawMany();

      const countMap = new Map<number, number>(
        countsRaw.map((row) => [Number(row.id_categoria), Number(row.total)]),
      );

      const items: CategoryWithCount[] = result.items.map((cat) => ({
        ...cat,
        totalProductos: countMap.get(cat.id_categoria) || 0,
      }));

      return { ...result, items };
    } catch (err) {
      this.logger.error('Error retrieving categories', err.stack);
      throw new InternalServerErrorException('Failed to retrieve categories');
    }
  }

  async findOne(id: number): Promise<Category> {
    const category = await this.categoryRepository.findOne({
      where: { id_categoria: id },
    });
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found`);
    }
    return category;
  }

  async findBySlug(slug: string): Promise<Category> {
    const category = await this.categoryRepository.findOne({ where: { slug } });
    if (!category) {
      throw new NotFoundException(`Category with slug "${slug}" not found`);
    }
    return category;
  }

  async update(
    id: number,
    updateCategoryDto: UpdateCategoryDto,
  ): Promise<Category> {
    const category = await this.findOne(id);
    if (updateCategoryDto.slug) {
      updateCategoryDto.slug = await this.buildUniqueSlug(
        updateCategoryDto.slug,
        id,
      );
    }
    Object.assign(category, updateCategoryDto);
    return await this.categoryRepository.save(category);
  }

  async remove(id: number, type: 'soft' | 'hard' = 'soft'): Promise<void> {
    await this.findOne(id);
    if (type === 'hard') {
      await this.categoryRepository.delete(id);
    } else {
      await this.categoryRepository.softDelete(id);
    }
  }

  async restore(id: number): Promise<void> {
    await this.categoryRepository.restore(id);
  }
}
