import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { StoreConfigService } from './store-config.service';
import { UpdateStoreConfigDto } from './dto/update-store-config.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';

@ApiTags('Store Config')
@Controller('store-config')
export class StoreConfigController {
  constructor(private readonly storeConfigService: StoreConfigService) {}

  @Get()
  async getConfig() {
    const config = await this.storeConfigService.getConfig();
    return new SuccessResponseDto('Store configuration retrieved', config);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Put()
  async updateConfig(@Body() dto: UpdateStoreConfigDto) {
    const config = await this.storeConfigService.updateConfig(dto);
    return new SuccessResponseDto('Store configuration updated', config);
  }
}
