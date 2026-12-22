import { Test, TestingModule } from '@nestjs/testing';
import { MailService } from '../mail.service';
import { InternalServerErrorException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

jest.mock('nodemailer');

describe('MailService', () => {
  let service: MailService;

  const mockTransporter = {
    sendMail: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MailService],
    }).compile();

    service = module.get<MailService>(MailService);
    (nodemailer.createTransport as jest.Mock).mockReturnValue(mockTransporter);
    jest.clearAllMocks();
  });

  it('deberia estar definido', () => {
    expect(service).toBeDefined();
  });

  describe('sendMail', () => {
    it('deberia enviar un correo exitosamente', async () => {
      const mockInfo = { messageId: '12345' };
      mockTransporter.sendMail.mockResolvedValue(mockInfo);

      const result = await service.sendMail({
        to: 'test@example.com',
        subject: 'Test',
        message: 'Test message',
      });

      expect(mockTransporter.sendMail).toHaveBeenCalled();
      expect(result.messageId).toBe('12345');
    });

    it.each([
      [undefined, 465, true],
      ['587', 587, false],
    ])(
      'usa MAIL_PORT=%s y verifica el certificado',
      async (value, port, secure) => {
        const previous = process.env.MAIL_PORT;
        if (value) process.env.MAIL_PORT = value;
        else delete process.env.MAIL_PORT;
        mockTransporter.sendMail.mockResolvedValue({ messageId: '1' });
        await service.sendMail({ to: 'a@b.com', subject: 's', message: 'm' });
        if (previous === undefined) delete process.env.MAIL_PORT;
        else process.env.MAIL_PORT = previous;
        expect(nodemailer.createTransport).toHaveBeenCalledWith(
          expect.objectContaining({
            port,
            secure,
            requireTLS: !secure,
            tls: expect.objectContaining({ rejectUnauthorized: true }),
          }),
        );
      },
    );

    it('deberia lanzar InternalServerErrorException en caso de error', async () => {
      mockTransporter.sendMail.mockRejectedValue(new Error('Mail error'));

      await expect(
        service.sendMail({
          to: 'test@example.com',
          subject: 'Test',
          message: 'Test',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });
});
