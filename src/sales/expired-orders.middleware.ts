import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { runInBackground } from '../common/utils/background.util';
import { SalesService } from './sales.service';

/**
 * En serverless no hay proceso permanente: las visitas al catálogo liberan el
 * stock de los pedidos vencidos, aunque nadie llegue a comprar.
 */
@Injectable()
export class ExpiredOrdersMiddleware implements NestMiddleware {
  constructor(private readonly salesService: SalesService) {}

  use(_req: Request, _res: Response, next: NextFunction): void {
    runInBackground(
      'Pedidos vencidos',
      this.salesService.releaseExpiredOrdersIfDue(),
    );
    next();
  }
}
