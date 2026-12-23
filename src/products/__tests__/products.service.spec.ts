import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ProductsService } from '../products.service';
import { Product } from '../entities/product.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { ProductImage } from '../entities/product-image.entity';
import { ViewHistoryService } from '../../view-history/view-history.service';
import { ConflictException, NotFoundException } from '@nestjs/common';

jest.mock('nestjs-typeorm-paginate', () => ({
  paginate: jest.fn(),
}));

import { paginate } from 'nestjs-typeorm-paginate';

describe('ProductsService', () => {
  let service: ProductsService;

  const mockProduct = {
    id_producto: 1,
    nombre: 'Silla Ergonómica Aura',
    slug: 'silla-ergonomica-aura',
    precio_base: 220,
    precio_oferta: 189,
    material: 'Malla',
    id_categoria: 1,
    variantes: [
      {
        id_variante: 10,
        sku: 'JM-AURA-NEG',
        color_nombre: 'Negro',
        stock_actual: 12,
      },
    ],
    imagenes: [],
  };

  const mockQb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    withDeleted: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
  };

  const mockManager = {
    transaction: jest.fn((run) => run(mockManager)),
    getRepository: jest.fn((entity): any => {
      if (entity === ProductVariant) return mockVariantRepo;
      return entity === ProductImage ? mockImageRepo : mockProductRepo;
    }),
  };

  const mockProductRepo = {
    manager: mockManager,
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    softDelete: jest.fn(),
    delete: jest.fn(),
    restore: jest.fn(),
    createQueryBuilder: jest.fn(() => mockQb),
  };

  const mockVariantRepo = {
    create: jest.fn((v) => v),
    save: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  const mockImageRepo = {
    create: jest.fn((i) => i),
    save: jest.fn(),
    delete: jest.fn(),
  };

  const mockViewHistoryService = {
    removeViewsByProductId: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getRepositoryToken(Product), useValue: mockProductRepo },
        {
          provide: getRepositoryToken(ProductVariant),
          useValue: mockVariantRepo,
        },
        { provide: ViewHistoryService, useValue: mockViewHistoryService },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
    jest.clearAllMocks();
  });

  it('debería crear un producto con slug único y variante por defecto', async () => {
    mockProductRepo.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(mockProduct);
    mockProductRepo.create.mockReturnValue(mockProduct);
    mockProductRepo.save.mockResolvedValue(mockProduct);
    mockVariantRepo.save.mockResolvedValue([]);

    const result = await service.create({
      nombre: 'Silla Ergonómica Aura',
      descripcion: 'Respaldo en malla',
      precio_base: 220,
      id_categoria: 1,
      stock: 15,
    });

    expect(result.slug).toBe('silla-ergonomica-aura');
    expect(mockVariantRepo.save).toHaveBeenCalled();
  });

  it('informa un SKU repetido como conflicto', async () => {
    mockProductRepo.findOne.mockResolvedValue(null);
    mockProductRepo.save.mockResolvedValue(mockProduct);
    mockVariantRepo.save.mockRejectedValueOnce({ code: '23505' });
    await expect(
      service.create({
        nombre: 'X',
        descripcion: 'X',
        precio_base: 1,
        id_categoria: 1,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('debería listar productos con filtros paginados', async () => {
    (paginate as jest.Mock).mockResolvedValue({
      items: [{ id_producto: 1 }],
      meta: { totalItems: 1 },
    });
    mockProductRepo.find.mockResolvedValue([mockProduct]);

    const res = await service.findAll({
      page: 1,
      limit: 12,
      categoriaSlug: 'ergonomicas',
      soloDisponibles: 'true',
    });

    expect(res.items).toHaveLength(1);
    expect(res.items[0].variantes).toEqual(mockProduct.variantes);
    expect(mockQb.leftJoinAndSelect).toHaveBeenCalledTimes(1);
    expect(mockQb.andWhere).toHaveBeenCalled();
  });

  it('debería lanzar NotFoundException si no existe el slug', async () => {
    mockProductRepo.findOne.mockResolvedValue(null);
    await expect(service.findBySlug('inexistente')).rejects.toThrow(
      NotFoundException,
    );
  });
});
