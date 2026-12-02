import { Controller, Post, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PayphoneService } from './payphone.service';
import { ConfirmPayphoneDto, PreparePayphoneDto } from './dto/payphone.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';

interface AuthRequest {
  user: { userId?: number; id_usuario?: number; rol?: string };
}

@ApiTags('Payphone Ecuador')
@Controller('payphone')
export class PayphoneController {
  constructor(private readonly payphoneService: PayphoneService) {}

  private getRequester(req: AuthRequest) {
    return {
      userId: Number(req.user?.userId ?? req.user?.id_usuario),
      rol: req.user?.rol || 'cliente',
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('prepare-button')
  async prepareButton(
    @Body() dto: PreparePayphoneDto,
    @Req() req: AuthRequest,
  ) {
    const result = await this.payphoneService.prepareButton(
      dto.id_venta,
      dto.codigo_orden,
      this.getRequester(req),
    );
    return new SuccessResponseDto('Payphone button prepared', result);
  }

  @UseGuards(JwtAuthGuard)
  @Post('create-link')
  async createLink(@Body() dto: PreparePayphoneDto, @Req() req: AuthRequest) {
    const result = await this.payphoneService.createPaymentLink(
      dto.id_venta,
      dto.codigo_orden,
      this.getRequester(req),
    );
    return new SuccessResponseDto('Payphone payment link generated', result);
  }

  @Post('confirm')
  async confirm(@Body() dto: ConfirmPayphoneDto) {
    const result = await this.payphoneService.confirmTransaction(
      dto.id,
      dto.clientTxId,
      dto.demo,
    );
    return new SuccessResponseDto('Payphone transaction processed', result);
  }
}
