import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';

export class CreateProductVariantDto {
  @IsOptional()
  @IsInt()
  id_variante?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  sku: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  color_nombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  color_hex?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  acabado?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  precio_variante?: number | null;

  @IsInt()
  @Min(0)
  stock_actual: number;

  /** Stock que veía quien edita; permite aplicar solo la diferencia. */
  @IsOptional()
  @IsInt()
  @Min(0)
  stock_anterior?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock_minimo_alerta?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  ubicacion_bodega?: string;

  @IsOptional()
  @IsString()
  imagen_url?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
