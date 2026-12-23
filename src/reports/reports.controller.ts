import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ReportsService } from './reports.service';
import { toEcuadorIso } from '../common/utils/date.util';
import { SuccessResponseDto } from '../common/dto/response.dto';

@ApiTags('Reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'empleado')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('dashboard')
  async getDashboardStats() {
    const stats = await this.reportsService.getDashboardStats();
    return new SuccessResponseDto('Dashboard stats retrieved', stats);
  }

  @Get('analytics')
  async getSalesAnalytics(
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const analytics = await this.reportsService.getSalesAnalytics({ from, to });
    return new SuccessResponseDto('Sales analytics retrieved', analytics);
  }

  @Get('sales-export')
  async exportSalesCsv(
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('estado') estado?: string,
  ) {
    const csv = await this.reportsService.exportSalesCsv({ from, to, estado });
    const stamp = toEcuadorIso(new Date()).slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="jmodulares-pedidos-${stamp}.csv"`,
    );
    res.send(csv);
  }
}
