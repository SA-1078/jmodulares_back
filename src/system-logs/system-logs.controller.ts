import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { getAuthUserId } from '../auth/auth-user.util';
import type { AuthRequest } from '../auth/auth-user.util';
import { SystemLogsService } from './system-logs.service';
import { CreateSystemLogDto } from './dto/create-system-log.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Controller('system-logs')
export class SystemLogsController {
  constructor(private readonly systemLogsService: SystemLogsService) {}

  @Roles('admin', 'empleado')
  @Post()
  async create(@Body() dto: CreateSystemLogDto, @Req() req: AuthRequest) {
    // El autor siempre es quien hace la petición, para que no se pueda suplantar
    const log = await this.systemLogsService.create({
      ...dto,
      usuario_id: getAuthUserId(req),
    });
    return new SuccessResponseDto('Log created successfully', log);
  }

  @Get()
  async findAll() {
    const logs = await this.systemLogsService.findAll();
    return new SuccessResponseDto('Logs retrieved successfully', logs);
  }

  @Get('user/:id')
  async findByUser(@Param('id', ParseIntPipe) id: number) {
    const logs = await this.systemLogsService.findByUser(id);
    return new SuccessResponseDto('User logs retrieved successfully', logs);
  }
}
