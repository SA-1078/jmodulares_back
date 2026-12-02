import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class PreparePayphoneDto {
  @IsOptional()
  @IsInt()
  id_venta?: number;

  @IsOptional()
  @IsString()
  codigo_orden?: string;
}

export class ConfirmPayphoneDto {
  @IsInt()
  id: number;

  @IsString()
  @IsNotEmpty()
  clientTxId: string;

  @IsOptional()
  @IsString()
  demo?: string;
}
