import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ShippingZone } from './entities/shipping-zone.entity';
import {
  CalculateShippingDto,
  CreateShippingZoneDto,
  UpdateShippingZoneDto,
} from './dto/shipping.dto';
import { StoreConfigService } from '../store-config/store-config.service';

@Injectable()
export class ShippingService {
  constructor(
    @InjectRepository(ShippingZone)
    private readonly zoneRepository: Repository<ShippingZone>,
    private readonly storeConfigService: StoreConfigService,
  ) {}

  async findAll(onlyActive = false): Promise<ShippingZone[]> {
    return this.zoneRepository.find({
      where: onlyActive ? { activo: true } : {},
      order: { provincia: 'ASC', ciudad: 'ASC' },
    });
  }

  async create(dto: CreateShippingZoneDto): Promise<ShippingZone> {
    const zone = this.zoneRepository.create(dto);
    return this.zoneRepository.save(zone);
  }

  async update(id: number, dto: UpdateShippingZoneDto): Promise<ShippingZone> {
    const zone = await this.zoneRepository.findOne({ where: { id_zona: id } });
    if (!zone) throw new NotFoundException(`Shipping zone #${id} not found`);
    Object.assign(zone, dto);
    return this.zoneRepository.save(zone);
  }

  async remove(id: number): Promise<void> {
    await this.zoneRepository.delete(id);
  }

  async calculate(dto: CalculateShippingDto): Promise<{
    costo_envio: number;
    envio_gratis: boolean;
    dias_entrega_estimados: string;
    zona?: ShippingZone | null;
  }> {
    if (dto.tipo_entrega === 'RETIRO_LOCAL') {
      return {
        costo_envio: 0,
        envio_gratis: true,
        dias_entrega_estimados: 'Disponible según horario de tienda',
        zona: null,
      };
    }

    const config = await this.storeConfigService.getConfig();
    const freeThreshold = Number(config.envio_gratis_desde || 0);

    let zone: ShippingZone | null = null;
    if (dto.id_zona) {
      zone = await this.zoneRepository.findOne({
        where: { id_zona: dto.id_zona, activo: true },
      });
    } else if (dto.ciudad) {
      zone = await this.zoneRepository
        .createQueryBuilder('zone')
        .where('zone.activo = true AND zone.ciudad ILIKE :ciudad', {
          ciudad: dto.ciudad.trim(),
        })
        .getOne();
    }

    if (freeThreshold > 0 && dto.subtotal >= freeThreshold) {
      return {
        costo_envio: 0,
        envio_gratis: true,
        dias_entrega_estimados: zone?.dias_entrega_estimados || '24 a 72 horas',
        zona: zone,
      };
    }

    const baseRate = zone ? Number(zone.tarifa_base) : 12;
    const perKg = zone ? Number(zone.recargo_por_kg || 0) : 0;
    const weightFee = perKg * Number(dto.peso_total_kg || 0);
    const totalShipping = Number((baseRate + weightFee).toFixed(2));

    return {
      costo_envio: totalShipping,
      envio_gratis: false,
      dias_entrega_estimados: zone?.dias_entrega_estimados || '24 a 72 horas',
      zona: zone,
    };
  }
}
