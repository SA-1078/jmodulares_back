import { IsIn, IsOptional, Matches } from 'class-validator';
import { QueryDto } from '../../common/dto/query.dto';
import { ORDER_STATUSES } from '../sales-state-machine.helper';

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export class QuerySalesDto extends QueryDto {
  @IsOptional()
  @IsIn(ORDER_STATUSES)
  estado?: string;

  /** Días de Ecuador, "YYYY-MM-DD", ambos incluidos. */
  @IsOptional()
  @Matches(DAY, { message: 'La fecha inicial no es válida' })
  from?: string;

  @IsOptional()
  @Matches(DAY, { message: 'La fecha final no es válida' })
  to?: string;
}
