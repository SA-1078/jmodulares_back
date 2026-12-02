import { IsIn, IsOptional, IsString } from 'class-validator';

export class UpdateSaleDto {
  @IsOptional()
  @IsString()
  @IsIn([
    'PENDIENTE_PAGO',
    'POR_COORDINAR_WHATSAPP',
    'PAGADO',
    'EN_PREPARACION',
    'ENVIADO',
    'ENTREGADO',
    'CANCELADO',
  ])
  estado?: string;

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
