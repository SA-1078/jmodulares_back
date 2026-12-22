import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Limita intentos por IP y correo. Se combinan porque detrás de un proxy todas
 * las peticiones pueden compartir IP. El conteo es por instancia.
 */
@Injectable()
export class CredentialsThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: {
    ip?: string;
    body?: { email?: unknown };
  }): Promise<string> {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    return Promise.resolve(`${req.ip}|${email}`);
  }
}
