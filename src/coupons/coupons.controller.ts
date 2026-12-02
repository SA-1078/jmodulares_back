import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CouponsService } from './coupons.service';
import {
  CreateCouponDto,
  UpdateCouponDto,
  ValidateCouponDto,
} from './dto/coupon.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';

@ApiTags('Coupons')
@Controller('coupons')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Post('validate')
  async validate(@Body() dto: ValidateCouponDto) {
    const result = await this.couponsService.validateAndCompute(
      dto.codigo,
      dto.subtotal,
    );
    return new SuccessResponseDto('Coupon valid', {
      codigo: result.coupon.codigo,
      tipo: result.coupon.tipo,
      valor: Number(result.coupon.valor),
      descuento: result.descuento,
    });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Get()
  async findAll() {
    const coupons = await this.couponsService.findAll();
    return new SuccessResponseDto('Coupons retrieved', coupons);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post()
  async create(@Body() dto: CreateCouponDto) {
    const coupon = await this.couponsService.create(dto);
    return new SuccessResponseDto('Coupon created', coupon);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCouponDto,
  ) {
    const coupon = await this.couponsService.update(id, dto);
    return new SuccessResponseDto('Coupon updated', coupon);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.couponsService.remove(id);
    return new SuccessResponseDto('Coupon deleted', null);
  }
}
