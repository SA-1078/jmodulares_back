import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { assertOwnerOrStaff } from '../auth/auth-user.util';
import type { AuthRequest } from '../auth/auth-user.util';
import { CartsService } from './carts.service';
import { CreateCartDto } from './dto/create-cart.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';

@UseGuards(JwtAuthGuard)
@Controller('carts')
export class CartsController {
  constructor(private readonly cartsService: CartsService) {}

  @Post()
  async updateCart(@Body() dto: CreateCartDto, @Req() req: AuthRequest) {
    assertOwnerOrStaff(req, dto.usuario_id);
    // Crear o actualizar el carrito de compras del usuario
    const cart = await this.cartsService.createOrUpdate(dto);
    return new SuccessResponseDto('Cart updated successfully', cart);
  }

  @Get('user/:id')
  async findByUser(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
  ) {
    assertOwnerOrStaff(req, id);
    const cart = await this.cartsService.findByUser(id);
    return new SuccessResponseDto(
      'Cart retrieved successfully',
      cart || { items: [] },
    );
  }

  @Delete('user/:id')
  async delete(@Param('id', ParseIntPipe) id: number, @Req() req: AuthRequest) {
    assertOwnerOrStaff(req, id);
    // Vaciar el carrito del usuario
    await this.cartsService.delete(id);
    return new SuccessResponseDto('Cart cleared successfully', null);
  }
}
