import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';

export class UpdateInventoryDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  stock_actual?: number;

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
  @IsBoolean()
  activo?: boolean;
}
