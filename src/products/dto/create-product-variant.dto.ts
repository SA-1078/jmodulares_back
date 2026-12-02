import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateProductVariantDto {
  @IsOptional()
  @IsInt()
  id_variante?: number;

  @IsString()
  @IsNotEmpty()
  sku: string;

  @IsString()
  @IsNotEmpty()
  color_nombre: string;

  @IsOptional()
  @IsString()
  color_hex?: string;

  @IsOptional()
  @IsString()
  acabado?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  precio_variante?: number | null;

  @IsInt()
  @Min(0)
  stock_actual: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock_minimo_alerta?: number;

  @IsOptional()
  @IsString()
  ubicacion_bodega?: string;

  @IsOptional()
  @IsString()
  imagen_url?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
