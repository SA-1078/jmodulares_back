import { EntityManager } from 'typeorm';
import { Cart } from '../../carts/entities/cart.entity';
import { Comment } from '../../comments/entities/comment.entity';
import { ViewHistory } from '../../view-history/entities/view-history.entity';
import { removeUserWithData } from '../user-removal.helper';
import { User } from '../user.entity';

describe('removeUserWithData', () => {
  const calls: string[] = [];
  const logsQuery = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  };
  const manager = {
    delete: jest.fn(),
    update: jest.fn(() => calls.push('reseñas')),
    remove: jest.fn((user: User) => {
      calls.push('usuario');
      return user;
    }),
    createQueryBuilder: jest.fn(() => logsQuery),
  };
  const remove = (rol: string) =>
    removeUserWithData(
      manager as unknown as EntityManager,
      { id_usuario: 7, rol } as User,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    calls.length = 0;
  });

  it('borra carrito e historial y quita el nombre de las reseñas', async () => {
    await remove('cliente');

    expect(manager.delete).toHaveBeenCalledWith(Cart, { usuario_id: 7 });
    expect(manager.delete).toHaveBeenCalledWith(ViewHistory, { usuario_id: 7 });
    expect(manager.update).toHaveBeenCalledWith(
      Comment,
      { usuario_id: 7 },
      { autor_nombre: null },
    );
    // Al borrar el usuario, sus reseñas dejan de tener usuario_id
    expect(calls).toEqual(['reseñas', 'usuario']);
  });

  it('quita los datos personales de los registros de un cliente', async () => {
    await remove('cliente');

    expect(logsQuery.set).toHaveBeenCalledWith(
      expect.objectContaining({ usuario_id: null, ip: null }),
    );
    expect(logsQuery.execute).toHaveBeenCalledTimes(1);
  });

  it.each(['admin', 'empleado'])(
    'conserva los registros de acceso de un %s',
    async (rol) => {
      await remove(rol);

      expect(manager.createQueryBuilder).not.toHaveBeenCalled();
      expect(manager.remove).toHaveBeenCalledTimes(1);
    },
  );
});
