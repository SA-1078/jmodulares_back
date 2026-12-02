import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ViewHistoryService } from '../view-history.service';
import { ViewHistory } from '../entities/view-history.entity';
import { ProductsService } from '../../products/products.service';

describe('ViewHistoryService', () => {
  let service: ViewHistoryService;
  const mockRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((d) => d),
    save: jest.fn((d) => Promise.resolve(d)),
  };
  const mockProductsService = {
    findByIds: jest
      .fn()
      .mockResolvedValue([{ id_producto: 1, nombre: 'Silla Aura' }]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ViewHistoryService,
        { provide: getRepositoryToken(ViewHistory), useValue: mockRepo },
        { provide: ProductsService, useValue: mockProductsService },
      ],
    }).compile();
    service = module.get<ViewHistoryService>(ViewHistoryService);
    jest.clearAllMocks();
  });

  it('debería agregar una vista de silla al historial', async () => {
    mockRepo.findOne.mockResolvedValue(null);
    const res = await service.addView({ usuario_id: 1, id_producto: 1 });
    expect(res.visto).toHaveLength(1);
  });

  it('debería agregar una búsqueda al historial', async () => {
    mockRepo.findOne.mockResolvedValue(null);
    const res = await service.addSearch({
      usuario_id: 1,
      termino: 'ergonomica',
    });
    expect(res.busquedas[0].termino).toBe('ergonomica');
  });
});
