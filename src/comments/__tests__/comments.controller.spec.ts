import { Test, TestingModule } from '@nestjs/testing';
import { CommentsController } from '../comments.controller';
import { CommentsService } from '../comments.service';

describe('CommentsController', () => {
  let controller: CommentsController;
  const mockService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findByProduct: jest.fn(),
    getRatingSummary: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommentsController],
      providers: [{ provide: CommentsService, useValue: mockService }],
    }).compile();
    controller = module.get<CommentsController>(CommentsController);
    jest.clearAllMocks();
  });

  it('debería retornar reseñas y resumen de estrellas de una silla', async () => {
    mockService.findByProduct.mockResolvedValue([]);
    mockService.getRatingSummary.mockResolvedValue({ promedio: 4.8, total: 5 });
    const res = await controller.findByProduct(1);
    expect(res.data.summary.promedio).toBe(4.8);
  });
});
