import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  MaxLength,
} from 'class-validator';

export class CreateCommentDto {
  @IsOptional()
  @IsInt()
  usuario_id?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  autor_nombre?: string;

  @IsInt()
  id_producto: number;

  @IsInt()
  @Min(1)
  @Max(5)
  calificacion: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  comentario: string;
}
