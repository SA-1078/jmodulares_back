import {
  Controller,
  Get,
  Param,
  Res,
  Post,
  Body,
  Req,
  UseGuards,
  HttpStatus,
  HttpException,
  ParseIntPipe,
} from '@nestjs/common';
import { FacturasService } from './facturas.service';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GenerateFacturaDto } from './dto/generate-factura.dto';
import * as fs from 'fs';

interface AuthRequest {
  user: { userId?: number; id_usuario?: number; rol?: string };
}

@Controller('facturas')
export class FacturasController {
  constructor(private readonly facturasService: FacturasService) {}

  @Post('generate')
  @UseGuards(JwtAuthGuard)
  async generateFactura(
    @Body() generateFacturaDto: GenerateFacturaDto,
    @Req() req: AuthRequest,
  ) {
    const userId = Number(req.user?.userId ?? req.user?.id_usuario);
    const rol = req.user?.rol || 'cliente';
    await this.facturasService.assertOrderAccess(
      generateFacturaDto.saleId,
      userId,
      rol,
    );
    const fileName = await this.facturasService.generateFactura(
      generateFacturaDto.saleId,
    );
    return {
      message: 'Factura generada exitosamente',
      fileName,
      downloadUrl: `/facturas/download/${generateFacturaDto.saleId}`,
    };
  }

  @Get('download/:saleId')
  @UseGuards(JwtAuthGuard)
  async downloadFactura(
    @Param('saleId', ParseIntPipe) saleId: number,
    @Req() req: AuthRequest,
    @Res() res: Response,
  ) {
    try {
      const userId = Number(req.user?.userId ?? req.user?.id_usuario);
      const rol = req.user?.rol || 'cliente';
      await this.facturasService.assertOrderAccess(saleId, userId, rol);

      const fileName = await this.facturasService.generateFactura(saleId);
      const filePath = this.facturasService.getFacturaPath(fileName);

      if (!fs.existsSync(filePath)) {
        throw new HttpException('Factura no encontrada', HttpStatus.NOT_FOUND);
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename=comprobante-${saleId}.pdf`,
      );

      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);
    } catch (error) {
      throw new HttpException(
        error.message || 'Error al descargar la factura',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
