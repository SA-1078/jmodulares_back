import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  slug?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  imagen_url?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  color_fondo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  color_texto?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  orden?: number;
}
