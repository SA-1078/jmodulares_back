import { EntityManager } from 'typeorm';
import { Cart } from '../carts/entities/cart.entity';
import { Comment } from '../comments/entities/comment.entity';
import { SystemLog } from '../system-logs/entities/system-log.entity';
import { ViewHistory } from '../view-history/entities/view-history.entity';
import { User } from './user.entity';

/**
 * Elimina la cuenta y los datos personales ligados a ella, como promete la
 * política de privacidad. Los pedidos se conservan por obligación tributaria.
 */
export async function removeUserWithData(
  manager: EntityManager,
  user: User,
): Promise<User> {
  const usuario_id = user.id_usuario;
  await manager.delete(Cart, { usuario_id });
  await manager.delete(ViewHistory, { usuario_id });
  // La reseña sigue publicada, pero sin el nombre de su autor
  await manager.update(Comment, { usuario_id }, { autor_nombre: null });

  // Los accesos del personal se conservan para poder auditar el panel
  if (user.rol === 'cliente') {
    await manager
      .createQueryBuilder()
      .update(SystemLog)
      .set({
        usuario_id: null,
        ip: null,
        detalles: () => `detalles - 'email' - 'browser' - 'user_agent'`,
      })
      .where('usuario_id = :usuario_id', { usuario_id })
      .execute();
  }

  return manager.remove(user);
}
