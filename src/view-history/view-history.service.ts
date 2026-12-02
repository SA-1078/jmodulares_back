import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ViewHistory } from './entities/view-history.entity';
import { AddViewDto, AddSearchDto } from './dto/create-view-history.dto';
import { ProductsService } from '../products/products.service';

@Injectable()
export class ViewHistoryService {
  private readonly logger = new Logger(ViewHistoryService.name);

  constructor(
    @InjectRepository(ViewHistory)
    private readonly viewHistoryRepository: Repository<ViewHistory>,
    @Inject(forwardRef(() => ProductsService))
    private readonly productsService: ProductsService,
  ) {}

  private async getOrCreate(usuario_id: number): Promise<ViewHistory> {
    let record = await this.viewHistoryRepository.findOne({
      where: { usuario_id },
    });
    if (!record) {
      record = this.viewHistoryRepository.create({
        usuario_id,
        visto: [],
        busquedas: [],
      });
    }
    return record;
  }

  async addView(addViewDto: AddViewDto): Promise<ViewHistory> {
    const record = await this.getOrCreate(addViewDto.usuario_id);
    const list = Array.isArray(record.visto) ? record.visto : [];
    list.push({
      id_producto: addViewDto.id_producto,
      fecha: new Date().toISOString(),
    });
    record.visto = list.slice(-50);
    return this.viewHistoryRepository.save(record);
  }

  async addSearch(addSearchDto: AddSearchDto): Promise<ViewHistory> {
    const record = await this.getOrCreate(addSearchDto.usuario_id);
    const list = Array.isArray(record.busquedas) ? record.busquedas : [];
    list.push({
      termino: addSearchDto.termino.trim(),
      fecha: new Date().toISOString(),
    });
    record.busquedas = list.slice(-50);
    return this.viewHistoryRepository.save(record);
  }

  async findByUser(userId: number): Promise<ViewHistory | null> {
    return this.viewHistoryRepository.findOne({
      where: { usuario_id: userId },
    });
  }

  async removeViewsByProductId(productId: number): Promise<void> {
    try {
      const histories = await this.viewHistoryRepository.find();
      for (const h of histories) {
        if (!Array.isArray(h.visto)) continue;
        const filtered = h.visto.filter((v) => v.id_producto !== productId);
        if (filtered.length !== h.visto.length) {
          h.visto = filtered;
          await this.viewHistoryRepository.save(h);
        }
      }
    } catch (err) {
      this.logger.warn(
        `Failed to remove views for product ID ${productId}: ${err.message}`,
      );
    }
  }

  async getGlobalTopViews(limit = 5): Promise<any[]> {
    const histories = await this.viewHistoryRepository.find();
    const counts = new Map<number, number>();
    for (const h of histories) {
      for (const item of h.visto || []) {
        counts.set(item.id_producto, (counts.get(item.id_producto) || 0) + 1);
      }
    }

    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);

    const ids = top.map(([id]) => id);
    const products = ids.length
      ? await this.productsService.findByIds(ids)
      : [];
    const nameMap = new Map(products.map((p) => [p.id_producto, p.nombre]));

    return top.map(([id_producto, count]) => ({
      id_producto,
      count,
      nombre: nameMap.get(id_producto) || `Silla #${id_producto}`,
    }));
  }

  async getGlobalTopSearches(limit = 10): Promise<any[]> {
    const histories = await this.viewHistoryRepository.find();
    const counts = new Map<string, number>();
    for (const h of histories) {
      for (const item of h.busquedas || []) {
        const term = item.termino?.trim().toLowerCase();
        if (term) counts.set(term, (counts.get(term) || 0) + 1);
      }
    }

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([termino, count]) => ({ termino, count }));
  }
}
