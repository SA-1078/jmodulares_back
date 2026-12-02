import { Test, TestingModule } from '@nestjs/testing';
import { InventoryController } from '../inventory.controller';
import { InventoryService } from '../inventory.service';

describe('InventoryController', () => {
  let controller: InventoryController;
  const mockService = {
    findAll: jest.fn(),
    findLowStock: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InventoryController],
      providers: [{ provide: InventoryService, useValue: mockService }],
    }).compile();
    controller = module.get<InventoryController>(InventoryController);
    jest.clearAllMocks();
  });

  it('debería listar inventario', async () => {
    mockService.findAll.mockResolvedValue({ items: [], meta: {} });
    const res = await controller.findAll({ page: 1, limit: 10 });
    expect(res.success).toBe(true);
  });

  it('debería actualizar stock de una variante', async () => {
    mockService.update.mockResolvedValue({ id_variante: 1, stock_actual: 20 });
    const res = await controller.update(1, { stock_actual: 20 });
    expect(res.data.stock_actual).toBe(20);
  });
});
