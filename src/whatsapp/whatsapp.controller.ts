import { Controller, Post, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { WhatsappService } from './whatsapp.service';
import { CreateSaleDto } from '../sales/dto/create-sale.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';

interface AuthRequest {
  user: { userId?: number; id_usuario?: number };
}

@ApiTags('WhatsApp Commerce')
@Controller('whatsapp')
export class WhatsappController {
  constructor(private readonly whatsappService: WhatsappService) {}

  @UseGuards(JwtAuthGuard)
  @Post('order')
  async createOrder(@Body() dto: CreateSaleDto, @Req() req: AuthRequest) {
    const userId = Number(req.user?.userId ?? req.user?.id_usuario);
    const result = await this.whatsappService.createWhatsappOrder(dto, userId);
    return new SuccessResponseDto('WhatsApp order created', result);
  }
}
