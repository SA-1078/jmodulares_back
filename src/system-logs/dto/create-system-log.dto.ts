import {
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateSystemLogDto {
  @IsOptional()
  @IsInt()
  usuario_id?: number | null;

  @IsString()
  @IsNotEmpty()
  accion: string;

  @IsOptional()
  @IsString()
  ip?: string;

  @IsOptional()
  @IsObject()
  detalles?: Record<string, any>;
}
