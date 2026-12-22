import { ArgumentsHost, BadRequestException, Catch } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';

const INVALID_DATA_CODES = [
  '22001', // texto más largo que la columna
  '22003', // número fuera de rango
  '22021', // texto con caracteres no admitidos
];

export function isInvalidDataError(err: unknown): boolean {
  return (
    err instanceof QueryFailedError &&
    INVALID_DATA_CODES.includes(
      (err.driverError as { code?: string }).code ?? '',
    )
  );
}

/** Responde 400, y no 500, cuando la base rechaza un valor enviado por el cliente. */
@Catch(QueryFailedError)
export class InvalidDataFilter extends BaseExceptionFilter {
  catch(err: QueryFailedError, host: ArgumentsHost): void {
    super.catch(
      isInvalidDataError(err)
        ? new BadRequestException(
            'Algún dato es demasiado largo o está fuera del rango permitido',
          )
        : err,
      host,
    );
  }
}
