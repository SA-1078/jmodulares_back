import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';

export class CreateShippingZoneDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  provincia: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  ciudad: string;

  @IsNumber()
  @Min(0)
  tarifa_base: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  recargo_por_kg?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  dias_entrega_estimados?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class UpdateShippingZoneDto extends PartialType(CreateShippingZoneDto) {}

export class CalculateShippingDto {
  @IsString()
  @IsIn(['RETIRO_LOCAL', 'DOMICILIO'])
  tipo_entrega: 'RETIRO_LOCAL' | 'DOMICILIO';

  @IsOptional()
  @IsInt()
  id_zona?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  ciudad?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  provincia?: string;

  @IsNumber()
  @Min(0)
  subtotal: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  peso_total_kg?: number;
}
