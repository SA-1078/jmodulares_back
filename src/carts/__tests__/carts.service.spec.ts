import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CartsService } from '../carts.service';
import { Cart } from '../entities/cart.entity';
import { ProductsService } from '../../products/products.service';

describe('CartsService', () => {
  let service: CartsService;
  const mockRepo = {
    findOne: jest.fn(),
    create: jest.fn((d) => d),
    save: jest.fn((d) => Promise.resolve(d)),
    delete: jest.fn(),
  };
  const mockProductsService = {
    findVariantById: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartsService,
        { provide: getRepositoryToken(Cart), useValue: mockRepo },
        { provide: ProductsService, useValue: mockProductsService },
      ],
    }).compile();
    service = module.get<CartsService>(CartsService);
    jest.clearAllMocks();
  });

  it('debería crear carrito recalculando precios de variantes', async () => {
    mockProductsService.findVariantById.mockResolvedValue({
      id_producto: 1,
      id_variante: 10,
      precio_variante: 150,
      producto: { precio_base: 180 },
    });
    mockRepo.findOne.mockResolvedValue(null);

    const res = await service.createOrUpdate({
      usuario_id: 2,
      items: [{ id_producto: 1, id_variante: 10, cantidad: 2 }],
    });

    expect(res.items[0].subtotal).toBe(300);
  });

  it('aplica el mismo precio por volumen que el pedido', async () => {
    mockProductsService.findVariantById.mockResolvedValue({
      id_producto: 1,
      id_variante: 10,
      precio_variante: 150,
      producto: {
        precio_base: 180,
        precios_volumen: [{ min_cantidad: 5, precio_unitario: 120 }],
      },
    });
    mockRepo.findOne.mockResolvedValue(null);
    const res = await service.createOrUpdate({
      usuario_id: 2,
      items: [{ id_producto: 1, id_variante: 10, cantidad: 5 }],
    });
    expect(res.items[0].subtotal).toBe(600);
  });
});
