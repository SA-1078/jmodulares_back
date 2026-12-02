import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SystemLogsService } from '../system-logs.service';
import { SystemLog } from '../entities/system-log.entity';

describe('SystemLogsService', () => {
  let service: SystemLogsService;
  const mockRepo = {
    create: jest.fn((d) => d),
    save: jest.fn((d) => Promise.resolve(d)),
    find: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SystemLogsService,
        { provide: getRepositoryToken(SystemLog), useValue: mockRepo },
      ],
    }).compile();
    service = module.get<SystemLogsService>(SystemLogsService);
    jest.clearAllMocks();
  });

  it('debería guardar un log en PostgreSQL', async () => {
    const res = await service.create({ usuario_id: 1, accion: 'LOGIN' });
    expect(res.accion).toBe('LOGIN');
    expect(mockRepo.save).toHaveBeenCalled();
  });
});
