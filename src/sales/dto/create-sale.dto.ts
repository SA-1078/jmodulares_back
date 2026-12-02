import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSaleDetailDto {
  @IsInt()
  id_variante: number;

  @IsInt()
  @Min(1)
  cantidad: number;
}

export class CreateSaleDto {
  @IsOptional()
  @IsInt()
  id_usuario?: number;

  @IsString()
  @IsNotEmpty()
  cliente_nombre: string;

  @IsOptional()
  @IsString()
  @IsIn(['CEDULA', 'RUC', 'PASAPORTE'])
  cliente_tipo_id?: string;

  @IsOptional()
  @IsString()
  cliente_identificacion?: string;

  @IsOptional()
  @IsString()
  cliente_razon_social?: string;

  @IsEmail()
  cliente_email: string;

  @IsString()
  @IsNotEmpty()
  cliente_telefono: string;

  @IsString()
  @IsIn(['RETIRO_LOCAL', 'DOMICILIO'])
  tipo_entrega: 'RETIRO_LOCAL' | 'DOMICILIO';

  @IsOptional()
  @IsInt()
  id_zona_envio?: number;

  @IsOptional()
  @IsString()
  provincia?: string;

  @IsOptional()
  @IsString()
  ciudad?: string;

  @IsOptional()
  @IsString()
  direccion_entrega?: string;

  @IsOptional()
  @IsString()
  referencia_direccion?: string;

  @IsOptional()
  @IsString()
  fecha_entrega_preferida?: string;

  @IsOptional()
  @IsString()
  horario_entrega?: string;

  @IsOptional()
  @IsString()
  notas_pedido?: string;

  @IsOptional()
  @IsString()
  codigo_cupon?: string;

  @IsString()
  @IsIn(['PAYPHONE', 'WHATSAPP', 'PAYPAL', 'TRANSFERENCIA', 'EFECTIVO'])
  metodo_pago: string;

  @IsOptional()
  @IsString()
  estado?: string;

  @IsOptional()
  @IsNumber()
  total?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateSaleDetailDto)
  detalles: CreateSaleDetailDto[];
}
