import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  NotFoundException,
  ForbiddenException,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SalesService } from './sales.service';
import { SalesTrackingService } from './sales-tracking.service';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';
import { QuerySalesDto } from './dto/query-sales.dto';
import { withPaymentDeadline } from './sales-expiration.helper';

interface AuthRequest {
  user: { userId?: number; id_usuario?: number; rol?: string };
}

@ApiTags('Sales / Orders')
@Controller('sales')
export class SalesController {
  constructor(
    private readonly salesService: SalesService,
    private readonly salesTrackingService: SalesTrackingService,
  ) {}

  private getAuthUser(req: AuthRequest): { userId: number; rol: string } {
    const userId = Number(req.user?.userId ?? req.user?.id_usuario);
    const rol = req.user?.rol || 'cliente';
    return { userId, rol };
  }

  @UseGuards(JwtAuthGuard)
  @Get('track')
  async trackOrder(@Query('codigo') codigo: string, @Req() req: AuthRequest) {
    const { userId, rol } = this.getAuthUser(req);
    const tracking = await this.salesTrackingService.trackOrderForUser(
      codigo,
      userId,
      rol,
    );
    return new SuccessResponseDto('Order tracking retrieved', tracking);
  }

  @UseGuards(JwtAuthGuard)
  @Get('my-orders')
  async getMyOrders(@Req() req: AuthRequest) {
    const { userId } = this.getAuthUser(req);
    const orders = await this.salesService.findByUser(userId);
    return new SuccessResponseDto(
      'Your orders retrieved successfully',
      orders.map(withPaymentDeadline),
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(@Body() dto: CreateSaleDto, @Req() req: AuthRequest) {
    const { userId } = this.getAuthUser(req);
    const sale = await this.salesService.create(dto, userId);
    return new SuccessResponseDto(
      'Order created successfully',
      withPaymentDeadline(sale),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Get()
  async findAll(@Query() query: QuerySalesDto) {
    const result = await this.salesService.findAll(query);
    return new SuccessResponseDto('Orders retrieved successfully', {
      ...result,
      items: result.items.map(withPaymentDeadline),
    });
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
  ) {
    const sale = await this.salesService.findOne(id);
    if (!sale) throw new NotFoundException('Order not found');
    const { userId, rol } = this.getAuthUser(req);
    const isStaff = rol === 'admin' || rol === 'empleado';
    if (!isStaff && Number(sale.id_usuario) !== userId) {
      throw new ForbiddenException('No tienes permiso para ver este pedido');
    }
    return new SuccessResponseDto('Order retrieved successfully', sale);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSaleDto,
    @Req() req: AuthRequest,
  ) {
    const { userId } = this.getAuthUser(req);
    const sale = await this.salesService.update(id, dto, userId);
    if (!sale) throw new NotFoundException('Order not found');
    return new SuccessResponseDto('Order updated successfully', sale);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number, @Req() req: AuthRequest) {
    const { userId } = this.getAuthUser(req);
    const sale = await this.salesService.remove(id, userId);
    if (!sale) throw new NotFoundException('Order not found');
    return new SuccessResponseDto('Order deleted successfully', sale);
  }
}
