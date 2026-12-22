import {
  IsDefined,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';
import { OmitType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import { CreateSaleDto } from '../../sales/dto/create-sale.dto';

export class PayPalSaleDto extends OmitType(CreateSaleDto, [
  'metodo_pago',
] as const) {
  // Se acepta por compatibilidad, pero el servidor siempre usa 'PAYPAL'
  @IsOptional()
  @IsString()
  metodo_pago?: string;
}

export class CreatePayPalOrderDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => PayPalSaleDto)
  saleData: PayPalSaleDto;

  @IsString()
  @IsNotEmpty()
  returnUrl: string;

  @IsString()
  @IsNotEmpty()
  cancelUrl: string;
}

export class CapturePayPalOrderDto {
  @IsString()
  @Matches(/^[A-Za-z0-9-]+$/)
  paypalOrderId: string;

  // Llega como texto cuando el frontend lo toma de la URL de retorno
  @Type(() => Number)
  @IsInt()
  internalSaleId: number;
}
