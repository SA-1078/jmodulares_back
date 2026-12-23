import { BadRequestException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Coupon } from './entities/coupon.entity';

/** Cuenta un uso dentro de la transacción del pedido, sin superar el límite. */
export async function reserveCouponUsage(
  manager: EntityManager,
  couponId: number,
): Promise<void> {
  const result = await manager
    .createQueryBuilder()
    .update(Coupon)
    .set({ usos_actuales: () => 'usos_actuales + 1' })
    .where(
      'id_cupon = :couponId AND (usos_maximos IS NULL OR usos_actuales < usos_maximos)',
      { couponId },
    )
    .execute();
  if (result.affected !== 1) {
    throw new BadRequestException('El cupón alcanzó el límite de usos');
  }
}

/** Devuelve el uso de un pedido que se cancela o elimina sin haberse pagado. */
export async function releaseCouponUsage(
  manager: EntityManager,
  codigo?: string | null,
): Promise<void> {
  if (!codigo) return;
  await manager
    .createQueryBuilder()
    .update(Coupon)
    .set({ usos_actuales: () => 'GREATEST(usos_actuales - 1, 0)' })
    .where('codigo = :codigo', { codigo })
    .execute();
}
