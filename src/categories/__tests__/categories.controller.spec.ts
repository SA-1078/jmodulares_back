import { Test, TestingModule } from '@nestjs/testing';
import { CategoriesController } from '../categories.controller';
import { CategoriesService } from '../categories.service';

describe('CategoriesController', () => {
  let controller: CategoriesController;
  const mockService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    findBySlug: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    restore: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CategoriesController],
      providers: [{ provide: CategoriesService, useValue: mockService }],
    }).compile();
    controller = module.get<CategoriesController>(CategoriesController);
    jest.clearAllMocks();
  });

  it('debería retornar categorías', async () => {
    mockService.findAll.mockResolvedValue({ items: [], meta: {} });
    const res = await controller.findAll({ page: 1, limit: 10 });
    expect(res.success).toBe(true);
  });

  it('debería buscar categoría por slug', async () => {
    mockService.findBySlug.mockResolvedValue({
      id_categoria: 1,
      slug: 'gamer',
    });
    const res = await controller.findBySlug('gamer');
    expect(res.data.slug).toBe('gamer');
  });
});
