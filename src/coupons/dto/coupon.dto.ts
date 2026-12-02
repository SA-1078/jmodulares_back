import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';

export class CreateCouponDto {
  @IsString()
  @IsNotEmpty()
  codigo: string;

  @IsString()
  @IsIn(['PORCENTAJE', 'MONTO_FIJO'])
  tipo: 'PORCENTAJE' | 'MONTO_FIJO';

  @IsNumber()
  @Min(0)
  valor: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  compra_minima?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  usos_maximos?: number | null;

  @IsOptional()
  @IsDateString()
  fecha_expiracion?: string | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class UpdateCouponDto extends PartialType(CreateCouponDto) {}

export class ValidateCouponDto {
  @IsString()
  @IsNotEmpty()
  codigo: string;

  @IsNumber()
  @Min(0)
  subtotal: number;
}
