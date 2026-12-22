import { NotFoundException } from '@nestjs/common';
import { FaqService } from '../faq.service';

describe('FaqService', () => {
  const repository = { findOne: jest.fn() };
  const service = new FaqService(repository as any);

  it('no muestra al público una pregunta sin publicar', async () => {
    repository.findOne.mockResolvedValue(null);
    await expect(service.findOnePublic(4)).rejects.toThrow(NotFoundException);
    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id_faq: 4, activo: true },
    });
  });
});
