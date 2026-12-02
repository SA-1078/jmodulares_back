import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CategoriesService } from '../categories.service';
import { Category } from '../category.entity';
import { NotFoundException } from '@nestjs/common';

jest.mock('nestjs-typeorm-paginate', () => ({
  paginate: jest.fn(),
}));

import { paginate } from 'nestjs-typeorm-paginate';

describe('CategoriesService', () => {
  let service: CategoriesService;

  const mockCategory = {
    id_categoria: 1,
    nombre: 'Ergonómicas',
    slug: 'ergonomicas',
    descripcion: 'Sillas ergonómicas',
    color_fondo: '#E86F42',
    color_texto: '#2C1A14',
    orden: 1,
  };

  const mockQb = {
    where: jest.fn().mockReturnThis(),
    withDeleted: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue([{ id_categoria: 1, total: '5' }]),
  };

  const mockRepo = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    softDelete: jest.fn(),
    delete: jest.fn(),
    restore: jest.fn(),
    createQueryBuilder: jest.fn(() => mockQb),
    manager: { createQueryBuilder: jest.fn(() => mockQb) },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: getRepositoryToken(Category), useValue: mockRepo },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
    jest.clearAllMocks();
    mockQb.getRawMany.mockResolvedValue([{ id_categoria: 1, total: '5' }]);
  });

  it('debería crear categoría generando slug automáticamente', async () => {
    mockRepo.create.mockReturnValue(mockCategory);
    mockRepo.save.mockResolvedValue(mockCategory);
    const res = await service.create({ nombre: 'Ergonómicas' });
    expect(res.slug).toBe('ergonomicas');
  });

  it('debería retornar categorías con totalProductos', async () => {
    (paginate as jest.Mock).mockResolvedValue({
      items: [mockCategory],
      meta: { totalItems: 1 },
    });
    const res = await service.findAll({ page: 1, limit: 10 });
    expect(res.items[0].totalProductos).toBe(5);
  });

  it('debería lanzar NotFoundException si no existe', async () => {
    mockRepo.findOne.mockResolvedValue(null);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });
});
