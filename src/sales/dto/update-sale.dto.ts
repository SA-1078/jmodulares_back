import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ORDER_STATUSES } from '../sales-state-machine.helper';

export class UpdateSaleDto {
  @IsOptional()
  @IsString()
  @IsIn(ORDER_STATUSES)
  estado?: string;

  @IsOptional()
  @IsString()
  motivo_cambio?: string;

  @IsOptional()
  @IsBoolean()
  restaurar_stock?: boolean;

  @IsOptional()
  @IsString()
  notas_pedido?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  payphone_transaction_id?: string;

  @IsOptional()
  @IsString()
  payphone_payment_url?: string;
}
