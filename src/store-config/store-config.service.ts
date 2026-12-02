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

  private getEnvWhatsappNumber(): string {
    return (process.env.WHATSAPP_NUMBER || '').trim();
  }

  async getConfig(): Promise<StoreConfig> {
    const whatsappFromEnv = this.getEnvWhatsappNumber();
    const existing = await this.configRepository.findOne({
      where: {},
      order: { id_config: 'ASC' },
    });
    if (existing) {
      existing.whatsapp_numero = whatsappFromEnv;
      return existing;
    }

    const created = this.configRepository.create({
      nombre_tienda: process.env.STORE_NAME || '',
      whatsapp_numero: whatsappFromEnv,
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
    const rest = { ...dto };
    delete rest.whatsapp_numero;
    Object.assign(config, rest);
    config.whatsapp_numero = this.getEnvWhatsappNumber();
    return this.configRepository.save(config);
  }
}
