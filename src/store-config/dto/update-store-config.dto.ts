import { IsNumber, IsObject, IsOptional, IsString, Min } from 'class-validator';

export class UpdateStoreConfigDto {
  @IsOptional()
  @IsString()
  nombre_tienda?: string;

  @IsOptional()
  @IsString()
  slogan?: string;

  @IsOptional()
  @IsString()
  cintillo_superior?: string;

  @IsOptional()
  @IsString()
  whatsapp_numero?: string;

  @IsOptional()
  @IsString()
  email_contacto?: string;

  @IsOptional()
  @IsString()
  direccion_local?: string;

  @IsOptional()
  @IsString()
  horario_atencion?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  iva_porcentaje?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  envio_gratis_desde?: number;

  @IsOptional()
  @IsObject()
  datos_bancarios?: Record<string, any>;

  @IsOptional()
  @IsObject()
  redes_sociales?: Record<string, any>;

  @IsOptional()
  @IsObject()
  banners_home?: Record<string, any>;

  @IsOptional()
  @IsObject()
  politicas_legales?: Record<string, any>;
}
