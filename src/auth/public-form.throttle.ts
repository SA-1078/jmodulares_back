import { applyDecorators, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

const TEN_MINUTES = 10 * 60 * 1000;

/** Límite por IP para formularios que se envían sin sesión. */
export const ThrottlePublicForm = () =>
  applyDecorators(
    UseGuards(ThrottlerGuard),
    Throttle({ default: { limit: 10, ttl: TEN_MINUTES } }),
  );
