import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { InventoryService } from '../inventory.service';
import { ProductVariant } from '../../products/entities/product-variant.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('InventoryService', () => {
  let service: InventoryService;
  const mockVariant = {
    id_variante: 1,
    id_producto: 10,
    sku: 'JM-AURA-NEG',
    color_nombre: 'Negro',
    stock_actual: 5,
    stock_minimo_alerta: 3,
    ubicacion_bodega: 'Bodega Principal',
  };

  const mockRepo = {
    findOne: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: getRepositoryToken(ProductVariant), useValue: mockRepo },
      ],
    }).compile();
    service = module.get<InventoryService>(InventoryService);
    jest.clearAllMocks();
  });

  it('debería descontar stock usando EntityManager transaccional', async () => {
    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({ ...mockVariant })
        .mockResolvedValueOnce({ ...mockVariant, stock_actual: 3 }),
      save: jest.fn().mockResolvedValue({ ...mockVariant, stock_actual: 3 }),
    } as any;

    const updated = await service.reduceStockWithManager(manager, 1, 2);
    expect(updated.stock_actual).toBe(3);
    expect(manager.save).toHaveBeenCalled();
  });

  it('debería lanzar BadRequestException si stock es insuficiente', async () => {
    const manager = {
      findOne: jest.fn().mockResolvedValue({ ...mockVariant, stock_actual: 1 }),
    } as any;

    await expect(service.reduceStockWithManager(manager, 1, 5)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('debería lanzar NotFoundException si no existe la variante', async () => {
    const query: any = { getOne: jest.fn().mockResolvedValue(null) };
    for (const m of ['addSelect', 'leftJoinAndSelect', 'where']) {
      query[m] = jest.fn(() => query);
    }
    mockRepo.createQueryBuilder.mockReturnValue(query);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });
});
