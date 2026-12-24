import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CrmService } from '../crm.service';
import { Lead } from '../lead.entity';
import { MailService } from '../../mail/mail.service';

jest.mock('nestjs-typeorm-paginate', () => ({
  paginate: jest.fn(),
}));

import { paginate } from 'nestjs-typeorm-paginate';

describe('CrmService', () => {
  let service: CrmService;
  const mockLead = {
    id_lead: 1,
    nombre: 'Juan Pérez',
    email: 'juan@example.com',
    telefono: '0999999999',
    estado: 'nuevo',
    mensaje: 'Cotización corporativa de 20 sillas',
  };

  const mockQb = {
    where: jest.fn().mockReturnThis(),
    orWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
  };

  const mockRepo = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    countBy: jest.fn(),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(() => mockQb),
  };

  const mockMailService = {
    sendMail: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CrmService,
        { provide: getRepositoryToken(Lead), useValue: mockRepo },
        { provide: MailService, useValue: mockMailService },
      ],
    }).compile();

    service = module.get<CrmService>(CrmService);
    jest.clearAllMocks();
    mockMailService.sendMail.mockResolvedValue(undefined);
    mockRepo.countBy.mockResolvedValue(1);
  });

  it('deberia crear un lead y notificar por correo', async () => {
    mockRepo.create.mockReturnValue(mockLead);
    mockRepo.save.mockResolvedValue(mockLead);
    const result = await service.create(mockLead as any);
    expect(result).toEqual(mockLead);
    expect(mockMailService.sendMail).toHaveBeenCalled();
  });

  it('escapa el HTML que envía el cliente', async () => {
    mockRepo.save.mockResolvedValue({
      ...mockLead,
      nombre: '<img src=x>',
      mensaje: '<script>',
    });
    await service.create(mockLead as any);
    for (const [mail] of mockMailService.sendMail.mock.calls) {
      expect(mail.message).not.toMatch(/<img|<script/);
    }
  });

  it('no repite la respuesta automática al mismo correo en un día', async () => {
    mockRepo.save.mockResolvedValue({ ...mockLead });
    mockRepo.countBy.mockResolvedValue(2);
    await service.create(mockLead as any);
    expect(mockMailService.sendMail).toHaveBeenCalledTimes(1);
  });

  it('la respuesta automática no incluye texto del formulario', async () => {
    mockRepo.save.mockResolvedValue({ ...mockLead });
    await service.create(mockLead as any);
    const reply = mockMailService.sendMail.mock.calls[1][0];
    expect(reply.to).toBe(mockLead.email);
    expect(reply.message).not.toMatch(/Juan|Cotización/);
  });

  it('deberia retornar leads paginados', async () => {
    const paginated = { items: [mockLead], meta: { totalItems: 1 } };
    (paginate as jest.Mock).mockResolvedValue(paginated);
    const result = await service.findAll({ page: 1, limit: 10 });
    expect(result).toEqual(paginated);
  });

  it('deberia actualizar un lead existente', async () => {
    mockRepo.findOne.mockResolvedValue({ ...mockLead });
    mockRepo.save.mockResolvedValue({ ...mockLead, estado: 'contactado' });
    const result = await service.update(1, { estado: 'contactado' });
    expect(result?.estado).toBe('contactado');
  });
});
