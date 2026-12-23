import { ConflictException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { CouponsService } from '../coupons.service';
import { Coupon } from '../entities/coupon.entity';

describe('CouponsService', () => {
  const save = jest.fn();
  const service = new CouponsService({
    create: (data: Partial<Coupon>) => data,
    findOne: () => Promise.resolve({ id_cupon: 1, codigo: 'VIEJO' }),
    save,
  } as unknown as Repository<Coupon>);
  const dto = { codigo: 'promo', tipo: 'PORCENTAJE' as const, valor: 10 };

  it('responde 409 si el código ya existe, al crear y al editar', async () => {
    save.mockRejectedValue(
      Object.assign(new Error('duplicate key'), { code: '23505' }),
    );
    await expect(service.create(dto)).rejects.toThrow(ConflictException);
    await expect(service.update(1, { codigo: 'promo' })).rejects.toThrow(
      'Ya existe un cupón con el código PROMO',
    );
  });

  it('no oculta otros errores de la base', async () => {
    save.mockRejectedValue(new Error('conexión perdida'));
    await expect(service.create(dto)).rejects.toThrow('conexión perdida');
  });
});
