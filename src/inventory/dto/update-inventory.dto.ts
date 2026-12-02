import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpdateInventoryDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  stock_actual?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock_minimo_alerta?: number;

  @IsOptional()
  @IsString()
  ubicacion_bodega?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
