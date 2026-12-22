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
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { hideDeletedFromPublic } from '../auth/auth-user.util';
import type { OptionalAuthRequest } from '../auth/auth-user.util';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ProductsService } from './products.service';
import { ViewHistoryService } from '../view-history/view-history.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { runInBackground } from '../common/utils/background.util';
import { SuccessResponseDto } from '../common/dto/response.dto';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly viewHistoryService: ViewHistoryService,
    private readonly jwtService: JwtService,
  ) {}

  private getUserIdFromRequest(req?: Request): number | null {
    try {
      const authHeader = req?.headers?.authorization;
      if (!authHeader) return null;
      const token = authHeader.split(' ')[1];
      const decoded = this.jwtService.verify<{ sub?: number }>(token);
      return decoded?.sub ? Number(decoded.sub) : null;
    } catch {
      return null;
    }
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Post()
  async create(@Body() dto: CreateProductDto) {
    const product = await this.productsService.create(dto);
    return new SuccessResponseDto('Product created successfully', product);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  async findAll(@Query() query: QueryProductsDto, @Req() req?: Request) {
    if (query.search) {
      const userId = this.getUserIdFromRequest(req);
      if (userId) {
        runInBackground(
          'Historial de búsqueda',
          this.viewHistoryService.addSearch({
            usuario_id: userId,
            termino: query.search,
          }),
        );
      }
    }
    const result = await this.productsService.findAll(
      hideDeletedFromPublic(query, req as OptionalAuthRequest | undefined),
    );
    return new SuccessResponseDto('Products retrieved successfully', result);
  }

  @Get('filters')
  async getFilters(@Query('categoriaSlug') categoriaSlug?: string) {
    const facets = await this.productsService.getFacets(
      categoriaSlug ? String(categoriaSlug) : undefined,
    );
    return new SuccessResponseDto('Product filters retrieved', facets);
  }

  @Get('slug/:slug')
  async findBySlug(@Param('slug') slug: string, @Req() req?: Request) {
    const product = await this.productsService.findBySlug(slug);
    const userId = this.getUserIdFromRequest(req);
    if (userId) {
      runInBackground(
        'Historial de vista',
        this.viewHistoryService.addView({
          usuario_id: userId,
          id_producto: product.id_producto,
        }),
      );
    }
    return new SuccessResponseDto('Product retrieved successfully', product);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number, @Req() req?: Request) {
    const userId = this.getUserIdFromRequest(req);
    if (userId) {
      runInBackground(
        'Historial de vista',
        this.viewHistoryService.addView({
          usuario_id: userId,
          id_producto: id,
        }),
      );
    }
    const product = await this.productsService.findOne(id);
    return new SuccessResponseDto('Product retrieved successfully', product);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
  ) {
    const product = await this.productsService.update(id, dto);
    return new SuccessResponseDto('Product updated successfully', product);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Query('type') type: 'soft' | 'hard' = 'soft',
  ) {
    await this.productsService.remove(id, type);
    const message =
      type === 'hard' ? 'Product permanently deleted' : 'Product deactivated';
    return new SuccessResponseDto(message, null);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post(':id/restore')
  async restore(@Param('id', ParseIntPipe) id: number) {
    await this.productsService.restore(id);
    return new SuccessResponseDto('Product restored successfully', null);
  }
}
