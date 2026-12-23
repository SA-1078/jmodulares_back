import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException } from '@nestjs/common';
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

  it('no debería exponer datos privados del autor', async () => {
    mockRepo.find.mockResolvedValue([
      {
        id_resena: 1,
        usuario: {
          id_usuario: 4,
          nombre: 'Ana',
          email: 'ana@test.com',
          password_hash: 'hash',
        },
      },
    ]);
    const publicAuthor = { id_usuario: 4, nombre: 'Ana' };
    expect((await service.findAll())[0].usuario).toEqual(publicAuthor);
    expect((await service.findByProduct(1))[0].usuario).toEqual(publicAuthor);
  });

  it('solo el autor o el personal edita una reseña, y solo el personal modera', async () => {
    mockRepo.findOne.mockResolvedValue({ id_resena: 1, usuario_id: 4 });
    const author = { userId: 4, isStaff: false };
    const other = { userId: 5, isStaff: false };
    const staff = { userId: 9, isStaff: true };
    await expect(service.update(1, { comentario: 'x' }, other)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.update(1, { moderado: true }, author)).rejects.toThrow(
      ForbiddenException,
    );
    await service.update(1, { comentario: 'ok' }, author);
    await service.update(1, { moderado: true }, staff);
    expect(mockRepo.save).toHaveBeenCalledTimes(2);
  });

  it('debería listar reseñas por producto', async () => {
    mockRepo.find.mockResolvedValue([
      { id_resena: 1, calificacion: 5, autor_nombre: 'Ana' },
    ]);
    const list = await service.findByProduct(1);
    expect(list[0].authorName).toBe('Ana');
  });
});
