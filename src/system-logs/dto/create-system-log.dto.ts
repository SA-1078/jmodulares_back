import {
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateSystemLogDto {
  @IsOptional()
  @IsInt()
  usuario_id?: number | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  accion: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  ip?: string;

  @IsOptional()
  @IsObject()
  detalles?: Record<string, any>;
}
