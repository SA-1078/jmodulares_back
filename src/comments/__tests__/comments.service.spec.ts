import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { CommentsService } from '../comments.service';
import { SaleDetail } from '../../sales/sale-detail.entity';
import { Comment } from '../entities/comment.entity';

describe('CommentsService', () => {
  let service: CommentsService;
  const mockRepo = {
    create: jest.fn((d) => d),
    save: jest.fn((d) => Promise.resolve(d)),
    find: jest.fn(),
    findOne: jest.fn(),
    existsBy: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockSaleDetailRepo = { existsBy: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: getRepositoryToken(Comment), useValue: mockRepo },
        {
          provide: getRepositoryToken(SaleDetail),
          useValue: mockSaleDetailRepo,
        },
      ],
    }).compile();
    service = module.get<CommentsService>(CommentsService);
    jest.clearAllMocks();
  });

  it('publica la reseña de quien compró y deja pendiente la del resto', async () => {
    const dto = { id_producto: 1, calificacion: 5, comentario: 'Excelente' };
    mockRepo.existsBy.mockResolvedValue(false);
    mockSaleDetailRepo.existsBy.mockResolvedValueOnce(true);
    expect(await service.create(dto, 4)).toMatchObject({
      usuario_id: 4,
      moderado: true,
    });
    mockSaleDetailRepo.existsBy.mockResolvedValueOnce(false);
    expect((await service.create(dto, 5)).moderado).toBe(false);
  });

  it('rechaza una segunda reseña de la misma silla', async () => {
    mockRepo.existsBy.mockResolvedValue(true);
    await expect(
      service.create({ id_producto: 1, calificacion: 5, comentario: 'x' }, 4),
    ).rejects.toThrow(ConflictException);
    expect(mockRepo.save).not.toHaveBeenCalled();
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
