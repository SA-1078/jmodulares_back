import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ShippingService } from './shipping.service';
import {
  CalculateShippingDto,
  CreateShippingZoneDto,
  UpdateShippingZoneDto,
} from './dto/shipping.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';

@ApiTags('Shipping')
@Controller('shipping')
export class ShippingController {
  constructor(private readonly shippingService: ShippingService) {}

  @Get('zones')
  async findZones(@Query('all') all?: string) {
    const zones = await this.shippingService.findAll(all !== 'true');
    return new SuccessResponseDto('Shipping zones retrieved', zones);
  }

  @Post('calculate')
  async calculate(@Body() dto: CalculateShippingDto) {
    const result = await this.shippingService.calculate(dto);
    return new SuccessResponseDto('Shipping calculated', result);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post('zones')
  async create(@Body() dto: CreateShippingZoneDto) {
    const zone = await this.shippingService.create(dto);
    return new SuccessResponseDto('Shipping zone created', zone);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Put('zones/:id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateShippingZoneDto,
  ) {
    const zone = await this.shippingService.update(id, dto);
    return new SuccessResponseDto('Shipping zone updated', zone);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Delete('zones/:id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.shippingService.remove(id);
    return new SuccessResponseDto('Shipping zone deleted', null);
  }
}
