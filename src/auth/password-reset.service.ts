import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { Repository } from 'typeorm';
import { PasswordReset } from './entities/password-reset.entity';

const MINUTE = 60 * 1000;
const CODE_TTL = 15 * MINUTE;
const RESEND_COOLDOWN = MINUTE;
const SEND_WINDOW = 60 * MINUTE;
const MAX_SENDS_PER_WINDOW = 5;
const MAX_ATTEMPTS = 5;

/** Códigos en base de datos: sobreviven a reinicios y a varias instancias. */
@Injectable()
export class PasswordResetService {
  constructor(
    @InjectRepository(PasswordReset)
    private readonly resetRepository: Repository<PasswordReset>,
  ) {}

  /** Devuelve un código nuevo, o null si se alcanzó el límite de envíos. */
  async issue(userId: number): Promise<string | null> {
    const now = Date.now();
    const previous = await this.resetRepository.findOne({
      where: { id_usuario: userId },
    });
    const windowActive =
      previous && now - previous.ventana_inicio.getTime() < SEND_WINDOW;
    if (previous) {
      if (now - previous.enviado_en.getTime() < RESEND_COOLDOWN) return null;
      if (windowActive && previous.envios >= MAX_SENDS_PER_WINDOW) return null;
    }

    const code = randomInt(100000, 1000000).toString();
    await this.resetRepository.upsert(
      {
        id_usuario: userId,
        codigo_hash: await bcrypt.hash(code, 10),
        expira_en: new Date(now + CODE_TTL),
        intentos: 0,
        enviado_en: new Date(now),
        ventana_inicio: windowActive ? previous.ventana_inicio : new Date(now),
        envios: windowActive ? previous.envios + 1 : 1,
      },
      ['id_usuario'],
    );
    return code;
  }

  /** Verifica el código y lo invalida si es correcto. */
  async consume(userId: number, code: string): Promise<boolean> {
    // El intento se cuenta antes de comparar, para que las peticiones
    // simultáneas no superen el límite
    const attempt = await this.resetRepository
      .createQueryBuilder()
      .update(PasswordReset)
      .set({ intentos: () => 'intentos + 1' })
      .where('id_usuario = :userId AND intentos < :max AND expira_en > :now', {
        userId,
        max: MAX_ATTEMPTS,
        now: new Date(),
      })
      .execute();
    if (attempt.affected !== 1) return false;

    const entry = await this.resetRepository.findOne({
      where: { id_usuario: userId },
    });
    if (!entry || !(await bcrypt.compare(code, entry.codigo_hash))) {
      return false;
    }
    const deleted = await this.resetRepository.delete({
      id_usuario: userId,
      codigo_hash: entry.codigo_hash,
    });
    return deleted.affected === 1;
  }
}
