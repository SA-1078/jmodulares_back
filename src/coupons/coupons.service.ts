import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Coupon } from './entities/coupon.entity';
import { CreateCouponDto, UpdateCouponDto } from './dto/coupon.dto';

@Injectable()
export class CouponsService {
  constructor(
    @InjectRepository(Coupon)
    private readonly couponRepository: Repository<Coupon>,
  ) {}

  async findAll(): Promise<Coupon[]> {
    return this.couponRepository.find({ order: { id_cupon: 'DESC' } });
  }

  async create(dto: CreateCouponDto): Promise<Coupon> {
    const coupon = this.couponRepository.create({
      ...dto,
      codigo: dto.codigo.trim().toUpperCase(),
      fecha_expiracion: dto.fecha_expiracion
        ? new Date(dto.fecha_expiracion)
        : null,
    });
    return this.couponRepository.save(coupon);
  }

  async update(id: number, dto: UpdateCouponDto): Promise<Coupon> {
    const coupon = await this.couponRepository.findOne({
      where: { id_cupon: id },
    });
    if (!coupon) throw new NotFoundException(`Coupon #${id} not found`);
    if (dto.codigo) dto.codigo = dto.codigo.trim().toUpperCase();
    Object.assign(coupon, {
      ...dto,
      fecha_expiracion:
        dto.fecha_expiracion !== undefined
          ? dto.fecha_expiracion
            ? new Date(dto.fecha_expiracion)
            : null
          : coupon.fecha_expiracion,
    });
    return this.couponRepository.save(coupon);
  }

  async remove(id: number): Promise<void> {
    await this.couponRepository.delete(id);
  }

  async validateAndCompute(
    codigo: string,
    subtotal: number,
  ): Promise<{ coupon: Coupon; descuento: number }> {
    const normalized = codigo.trim().toUpperCase();
    const coupon = await this.couponRepository.findOne({
      where: { codigo: normalized, activo: true },
    });
    if (!coupon) {
      throw new BadRequestException('Cupón inválido o inactivo');
    }
    if (coupon.fecha_expiracion && new Date() > coupon.fecha_expiracion) {
      throw new BadRequestException('El cupón ha expirado');
    }
    if (
      coupon.usos_maximos !== null &&
      coupon.usos_actuales >= coupon.usos_maximos
    ) {
      throw new BadRequestException('El cupón alcanzó el límite de usos');
    }
    if (subtotal < Number(coupon.compra_minima)) {
      throw new BadRequestException(
        `Compra mínima de $${Number(coupon.compra_minima).toFixed(2)} para usar este cupón`,
      );
    }

    const rawDiscount =
      coupon.tipo === 'PORCENTAJE'
        ? (subtotal * Number(coupon.valor)) / 100
        : Number(coupon.valor);
    const descuento = Number(Math.min(rawDiscount, subtotal).toFixed(2));
    return { coupon, descuento };
  }

  async incrementUsage(id: number): Promise<void> {
    await this.couponRepository.increment({ id_cupon: id }, 'usos_actuales', 1);
  }
}
