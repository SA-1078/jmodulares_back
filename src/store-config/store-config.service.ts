import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StoreConfig } from './entities/store-config.entity';
import { UpdateStoreConfigDto } from './dto/update-store-config.dto';

@Injectable()
export class StoreConfigService {
  constructor(
    @InjectRepository(StoreConfig)
    private readonly configRepository: Repository<StoreConfig>,
  ) {}

  async getConfig(): Promise<StoreConfig> {
    const existing = await this.configRepository.findOne({
      where: {},
      order: { id_config: 'ASC' },
    });
    if (existing) return existing;

    const created = this.configRepository.create({
      nombre_tienda: process.env.STORE_NAME || '',
      whatsapp_numero: process.env.WHATSAPP_NUMBER || '',
      email_contacto: process.env.MAIL_USER || '',
      iva_porcentaje: Number(process.env.IVA_RATE || 15),
      envio_gratis_desde: 0,
      datos_bancarios: null,
      redes_sociales: null,
      banners_home: null,
    });
    return this.configRepository.save(created);
  }

  async updateConfig(dto: UpdateStoreConfigDto): Promise<StoreConfig> {
    const config = await this.getConfig();
    Object.assign(config, dto);
    return this.configRepository.save(config);
  }
}
