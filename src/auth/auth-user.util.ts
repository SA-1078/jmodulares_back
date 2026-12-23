import { ForbiddenException } from '@nestjs/common';

export interface AuthRequest {
  user: { userId?: number; id_usuario?: number; rol?: string };
}

/** Con OptionalJwtAuthGuard: `user` es null para visitantes. */
export interface OptionalAuthRequest {
  user?: AuthRequest['user'] | null;
}

export function getAuthUserId(req: AuthRequest): number {
  return Number(req.user.userId ?? req.user.id_usuario);
}

export function isStaff(user?: AuthRequest['user'] | null): boolean {
  return user?.rol === 'admin' || user?.rol === 'empleado';
}

/** Los registros eliminados solo se listan para el personal de la tienda. */
export function hideDeletedFromPublic<T extends { withDeleted?: string }>(
  query: T,
  req?: OptionalAuthRequest,
): T {
  return isStaff(req?.user) ? query : { ...query, withDeleted: undefined };
}

/** Solo el propio usuario, o el personal de la tienda, puede acceder a sus datos. */
export function assertOwnerOrStaff(req: AuthRequest, ownerId: number): void {
  if (!isStaff(req.user) && getAuthUserId(req) !== ownerId) {
    throw new ForbiddenException(
      'No tienes permiso para acceder a los datos de este usuario',
    );
  }
}
