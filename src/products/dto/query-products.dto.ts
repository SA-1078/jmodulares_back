import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { QueryDto } from '../../common/dto/query.dto';

export class QueryProductsDto extends QueryDto {
  /** Ids separados por comas, para favoritos y comparador. */
  @IsOptional()
  @Matches(/^\d{1,9}(,\d{1,9}){0,99}$/, {
    message: 'ids debe tener hasta 100 números separados por comas',
  })
  ids?: string;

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
