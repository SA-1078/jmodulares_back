import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { ShippingZone } from './entities/shipping-zone.entity';
import {
  CalculateShippingDto,
  CreateShippingZoneDto,
  UpdateShippingZoneDto,
} from './dto/shipping.dto';
import { StoreConfig } from '../store-config/entities/store-config.entity';
import { toSlug } from '../common/utils/slug.util';
import { StoreConfigService } from '../store-config/store-config.service';

const FALLBACK_ZONE_CITY = 'resto-del-ecuador';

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

  /**
   * La zona se decide por la ciudad de entrega. La zona que envía el cliente solo
   * se acepta si coincide, para que no pueda elegir una tarifa más barata.
   */
  private async resolveZone(
    dto: CalculateShippingDto,
    repository: Repository<ShippingZone>,
  ): Promise<ShippingZone | null> {
    const zones = await repository.find({
      where: { activo: true },
      order: { id_zona: 'ASC' },
    });
    const requested = zones.find((zone) => zone.id_zona === dto.id_zona);
    const city = toSlug(dto.ciudad ?? '');
    if (!city && requested) return requested;

    const province = toSlug(dto.provincia ?? '');
    const sameCity = zones.filter((zone) => toSlug(zone.ciudad) === city);
    const zone =
      sameCity.find((z) => toSlug(z.provincia) === province) ??
      sameCity[0] ??
      zones.find((z) => toSlug(z.ciudad) === FALLBACK_ZONE_CITY) ??
      null;

    if (dto.id_zona && dto.id_zona !== zone?.id_zona) {
      throw new BadRequestException(
        zone
          ? `La zona de envío no corresponde a la ciudad indicada. Selecciona "${zone.ciudad}".`
          : 'La zona de envío no corresponde a la ciudad indicada.',
      );
    }
    return zone;
  }

  async calculate(
    dto: CalculateShippingDto,
    context: { manager?: EntityManager; config?: StoreConfig } = {},
  ): Promise<{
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

    const config =
      context.config ?? (await this.storeConfigService.getConfig());
    const freeThreshold = Number(config.envio_gratis_desde || 0);

    const zone = await this.resolveZone(
      dto,
      context.manager?.getRepository(ShippingZone) ?? this.zoneRepository,
    );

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
