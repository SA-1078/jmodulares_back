import { IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { QueryDto } from '../../common/dto/query.dto';

export class QueryProductsDto extends QueryDto {
  @IsOptional()
  @IsString()
  categoriaSlug?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id_categoria?: number;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  material?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrecio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrecio?: number;

  @IsOptional()
  @IsString()
  soloDisponibles?: string;

  @IsOptional()
  @IsString()
  destacados?: string;

  @IsOptional()
  @IsString()
  enOferta?: string;
}
