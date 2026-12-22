export const STORE_TIME_ZONE = 'America/Guayaquil';

// Ecuador continental: UTC-5 todo el año, sin horario de verano
const ECUADOR_OFFSET = '-05:00';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Fecha y hora de Ecuador como "YYYY-MM-DDTHH:mm:ss.sssZ" (para mostrar o agrupar). */
export function toEcuadorIso(date: Date | string): string {
  return new Date(new Date(date).getTime() - 5 * HOUR_MS).toISOString();
}

export function ecuadorDayStart(day: string): Date {
  return new Date(`${day}T00:00:00.000${ECUADOR_OFFSET}`);
}

export function ecuadorDayEnd(day: string): Date {
  return new Date(`${day}T23:59:59.999${ECUADOR_OFFSET}`);
}

/** Una fecha con hora pero sin zona horaria se entiende como hora de Ecuador. */
export function parseExpirationDate(value: string): Date {
  const isLocalDateTime =
    value.includes('T') && !/(Z|[+-]\d{2}(:?\d{2})?)$/i.test(value);
  if (!isLocalDateTime) return new Date(value);
  const date = new Date(`${value}${ECUADOR_OFFSET}`);
  // Las 19:00 de Ecuador son medianoche UTC, que se reserva para "día completo"
  return date.getTime() % DAY_MS === 0 ? new Date(date.getTime() - 1) : date;
}

/** Un vencimiento sin hora (medianoche UTC) vale hasta el fin de ese día en Ecuador. */
export function isExpired(expiration: Date, now = new Date()): boolean {
  const time = expiration.getTime();
  const limit = time % DAY_MS === 0 ? time + DAY_MS + 5 * HOUR_MS : time;
  return now.getTime() >= limit;
}
