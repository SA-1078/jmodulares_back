import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Identifica al usuario si hay un token válido, pero permite visitantes. */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser>(_err: unknown, user: TUser | false): TUser | null {
    return user || null;
  }
}
