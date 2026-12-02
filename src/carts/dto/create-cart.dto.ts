import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CartItemDto {
  @IsInt()
  id_producto: number;

  @IsInt()
  id_variante: number;

  @IsInt()
  @Min(1)
  cantidad: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  precio_unitario?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  subtotal?: number;
}

export class CreateCartDto {
  @IsInt()
  usuario_id: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CartItemDto)
  items: CartItemDto[];
}
