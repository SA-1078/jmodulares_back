import { ConfigService } from '@nestjs/config';

const INSECURE_SECRETS = [
  'secretKey',
  'genera_un_secreto_largo_y_aleatorio_aqui',
];

/** Impide arrancar sin un JWT_SECRET propio: con uno conocido se falsifican sesiones. */
export function getJwtSecret(configService: ConfigService): string {
  const secret = configService.get<string>('JWT_SECRET')?.trim();
  if (!secret || INSECURE_SECRETS.includes(secret)) {
    throw new Error(
      'JWT_SECRET no está configurado o usa un valor de ejemplo. Define un secreto largo y aleatorio.',
    );
  }
  return secret;
}
