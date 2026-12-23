import * as nodemailer from 'nodemailer';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { MailMessage } from './dto/send-mail.dto';

@Injectable()
export class MailService {
  async sendMail(dto: MailMessage) {
    const port = Number(process.env.MAIL_PORT) || 465;
    const secure = port === 465;
    const transporter = nodemailer.createTransport({
      host: process.env.MAIL_HOST || 'smtp.gmail.com',
      port,
      secure,
      // Fuera del 465 se exige STARTTLS: nunca se envía la clave sin cifrar
      requireTLS: !secure,
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
      },
      tls: {
        // Solo para equipos locales cuyo antivirus intercepta el correo
        rejectUnauthorized: process.env.MAIL_ALLOW_INVALID_CERT !== 'true',
        minVersion: 'TLSv1.2',
      },
    });

    try {
      const mailOptions: any = {
        from: process.env.MAIL_USER,
        to: dto.to,
        subject: dto.subject,
        html: dto.message,
      };

      // Add attachments if provided
      if (dto.attachments && dto.attachments.length > 0) {
        mailOptions.attachments = dto.attachments;
      }

      const info = await transporter.sendMail(mailOptions);

      return { messageId: info.messageId };
    } catch (error) {
      throw new InternalServerErrorException(
        `No se pudo enviar el correo: ${error.message || 'Error desconocido'}`,
      );
    }
  }
}
