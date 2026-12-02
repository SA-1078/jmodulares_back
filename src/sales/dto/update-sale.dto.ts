import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';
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
  payphone_transaction_id?: string;

  @IsOptional()
  @IsString()
  payphone_payment_url?: string;
}
