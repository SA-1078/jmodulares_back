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
  MaxLength,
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
  @MaxLength(140)
  cliente_nombre: string;

  @IsOptional()
  @IsString()
  @IsIn(['CEDULA', 'RUC', 'PASAPORTE'])
  cliente_tipo_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  cliente_identificacion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  cliente_razon_social?: string;

  @IsEmail()
  @MaxLength(150)
  cliente_email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  cliente_telefono: string;

  @IsString()
  @IsIn(['RETIRO_LOCAL', 'DOMICILIO'])
  tipo_entrega: 'RETIRO_LOCAL' | 'DOMICILIO';

  @IsOptional()
  @IsInt()
  id_zona_envio?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  provincia?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  ciudad?: string;

  @IsOptional()
  @IsString()
  direccion_entrega?: string;

  @IsOptional()
  @IsString()
  referencia_direccion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  fecha_entrega_preferida?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  horario_entrega?: string;

  @IsOptional()
  @IsString()
  notas_pedido?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  codigo_cupon?: string;

  @IsString()
  @IsIn(['PAYPHONE', 'WHATSAPP', 'PAYPAL', 'TRANSFERENCIA', 'EFECTIVO'])
  metodo_pago: string;

  @IsOptional()
  @IsString()
  @MaxLength(35)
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
