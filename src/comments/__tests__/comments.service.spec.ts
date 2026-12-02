import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CommentsService } from '../comments.service';
import { Comment } from '../entities/comment.entity';

describe('CommentsService', () => {
  let service: CommentsService;
  const mockRepo = {
    create: jest.fn((d) => d),
    save: jest.fn((d) => Promise.resolve(d)),
    find: jest.fn(),
    findOne: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: getRepositoryToken(Comment), useValue: mockRepo },
      ],
    }).compile();
    service = module.get<CommentsService>(CommentsService);
    jest.clearAllMocks();
  });

  it('debería crear una reseña de silla', async () => {
    const res = await service.create({
      id_producto: 1,
      calificacion: 5,
      comentario: 'Excelente soporte lumbar',
    });
    expect(res.calificacion).toBe(5);
  });

  it('debería listar reseñas por producto', async () => {
    mockRepo.find.mockResolvedValue([
      { id_resena: 1, calificacion: 5, autor_nombre: 'Ana' },
    ]);
    const list = await service.findByProduct(1);
    expect(list[0].authorName).toBe('Ana');
  });
});
