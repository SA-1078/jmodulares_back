import {
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';

export class UpdateStoreConfigDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nombre_tienda?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  slogan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  cintillo_superior?: string;

  @IsOptional()
  @IsString()
  @MaxLength(25)
  whatsapp_numero?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  email_contacto?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  direccion_local?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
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
