import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SystemLog } from './entities/system-log.entity';
import { CreateSystemLogDto } from './dto/create-system-log.dto';

@Injectable()
export class SystemLogsService {
  constructor(
    @InjectRepository(SystemLog)
    private readonly systemLogRepository: Repository<SystemLog>,
  ) {}

  async create(createSystemLogDto: CreateSystemLogDto): Promise<SystemLog> {
    const log = this.systemLogRepository.create(createSystemLogDto);
    return this.systemLogRepository.save(log);
  }

  async findAll(): Promise<SystemLog[]> {
    return this.systemLogRepository.find({
      order: { fecha: 'DESC' },
      take: 100,
    });
  }

  async findByUser(userId: number): Promise<SystemLog[]> {
    return this.systemLogRepository.find({
      where: { usuario_id: userId },
      order: { fecha: 'DESC' },
    });
  }
}
