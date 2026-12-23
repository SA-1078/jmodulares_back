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
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { hideDeletedFromPublic } from '../auth/auth-user.util';
import type { OptionalAuthRequest } from '../auth/auth-user.util';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';
import { QueryDto } from '../common/dto/query.dto';

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Post()
  async create(@Body() dto: CreateCategoryDto) {
    const category = await this.categoriesService.create(dto);
    return new SuccessResponseDto('Category created successfully', category);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  async findAll(@Query() query: QueryDto, @Req() req?: OptionalAuthRequest) {
    const result = await this.categoriesService.findAll(
      hideDeletedFromPublic(query, req),
    );
    return new SuccessResponseDto('Categories retrieved successfully', result);
  }

  @Get('slug/:slug')
  async findBySlug(@Param('slug') slug: string) {
    const category = await this.categoriesService.findBySlug(slug);
    return new SuccessResponseDto('Category retrieved successfully', category);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    const category = await this.categoriesService.findOne(id);
    return new SuccessResponseDto('Category retrieved successfully', category);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    const category = await this.categoriesService.update(id, dto);
    return new SuccessResponseDto('Category updated successfully', category);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Query('type') type: 'soft' | 'hard' = 'soft',
  ) {
    await this.categoriesService.remove(id, type);
    const message =
      type === 'hard' ? 'Category permanently deleted' : 'Category deactivated';
    return new SuccessResponseDto(message, null);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post(':id/restore')
  async restore(@Param('id', ParseIntPipe) id: number) {
    await this.categoriesService.restore(id);
    return new SuccessResponseDto('Category restored successfully', null);
  }
}
