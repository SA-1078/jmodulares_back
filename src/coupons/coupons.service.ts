import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { isExpired, parseExpirationDate } from '../common/utils/date.util';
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
        ? parseExpirationDate(dto.fecha_expiracion)
        : null,
    });
    return this.saveUnique(coupon);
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
            ? parseExpirationDate(dto.fecha_expiracion)
            : null
          : coupon.fecha_expiracion,
    });
    return this.saveUnique(coupon);
  }

  private async saveUnique(coupon: Coupon): Promise<Coupon> {
    try {
      return await this.couponRepository.save(coupon);
    } catch (err) {
      if (err.code === '23505') {
        throw new ConflictException(
          `Ya existe un cupón con el código ${coupon.codigo}`,
        );
      }
      throw err;
    }
  }

  async remove(id: number): Promise<void> {
    await this.couponRepository.delete(id);
  }

  async validateAndCompute(
    codigo: string,
    subtotal: number,
    manager?: EntityManager,
  ): Promise<{ coupon: Coupon; descuento: number }> {
    const normalized = codigo.trim().toUpperCase();
    const repository = manager?.getRepository(Coupon) ?? this.couponRepository;
    const coupon = await repository.findOne({
      where: { codigo: normalized, activo: true },
    });
    if (!coupon) {
      throw new BadRequestException('Cupón inválido o inactivo');
    }
    if (coupon.fecha_expiracion && isExpired(coupon.fecha_expiracion)) {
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
}
