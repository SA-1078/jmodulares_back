import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreateProductVariantDto } from './create-product-variant.dto';
import { CreateProductImageDto } from './create-product-image.dto';
import type {
  ProductDimensions,
  ProductSpecs,
  VolumePriceTier,
} from '../entities/product.entity';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  nombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  sku_base?: string;

  @IsString()
  @IsNotEmpty()
  descripcion: string;

  @IsNumber()
  @Min(0)
  precio_base: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  precio_oferta?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  material?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  peso_soportado_kg?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  peso_envio_kg?: number;

  @IsOptional()
  @IsObject()
  dimensiones?: ProductDimensions;

  @IsOptional()
  @IsObject()
  especificaciones?: ProductSpecs;

  @IsOptional()
  @IsArray()
  precios_volumen?: VolumePriceTier[];

  @IsOptional()
  @IsBoolean()
  requiere_armado?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  garantia_meses?: number;

  @IsOptional()
  @IsBoolean()
  es_destacado?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  etiqueta_promocion?: string | null;

  @IsOptional()
  @IsString()
  imagen_principal?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  meta_title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(320)
  meta_description?: string;

  @IsInt()
  id_categoria: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductVariantDto)
  variantes?: CreateProductVariantDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductImageDto)
  imagenes?: CreateProductImageDto[];
}
