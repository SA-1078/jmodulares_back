import { Logger } from '@nestjs/common';
import { waitUntil } from '@vercel/functions';

const logger = new Logger('BackgroundTask');

/**
 * Ejecuta una tarea sin retrasar la respuesta. En Vercel el proceso se congela
 * al responder, así que hay que registrarla para que llegue a terminar.
 */
export function runInBackground(name: string, task: Promise<unknown>): void {
  waitUntil(
    task.catch((err) => logger.warn(`${name}: ${err?.message ?? err}`)),
  );
}
