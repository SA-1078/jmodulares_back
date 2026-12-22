import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class SendMailDto {
  @IsEmail()
  to: string;

  @IsString()
  @IsNotEmpty()
  subject: string;

  @IsString()
  @IsNotEmpty()
  message: string;
}

/** Uso interno: los adjuntos leen archivos del servidor y nunca deben venir de una petición. */
export interface MailMessage extends SendMailDto {
  attachments?: Array<{
    filename: string;
    path?: string;
    content?: Buffer;
  }>;
}
