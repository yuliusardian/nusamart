import { PaginationDtoInterface } from '../../../../domain/dto/http/request/pagination.dto.interface.js';
import { OrderDirectionEnum } from '../../../../domain/enums/order-direction.enum.js';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, Matches } from 'class-validator';
import { Type } from 'class-transformer';
import { OrderFieldEnum } from '../../../../domain/enums/order-field.enum.js';

type PaginationDtoConstructor = new (...args: any[]) => PaginationDto;

export class PaginationDto implements PaginationDtoInterface {
  @ApiProperty({
    name: 'sortBy',
    default: OrderFieldEnum.CREATED_AT,
    enum: OrderFieldEnum,
    required: false,
  })
  @IsOptional()
  @IsString()
  readonly sortBy: string = OrderFieldEnum.CREATED_AT;

  @ApiProperty({
    name: 'sortOrder',
    default: OrderDirectionEnum.ASC,
    enum: OrderDirectionEnum,
    required: false,
  })
  @IsEnum(OrderDirectionEnum)
  @IsOptional()
  readonly sortOrder: OrderDirectionEnum = OrderDirectionEnum.DESC;

  @ApiProperty({
    default: 1,
    required: false,
  })
  @Type(() => Number)
  @IsInt()
  @IsOptional()
  readonly page: number = 1;

  @ApiProperty({
    default: 10,
    required: false,
  })
  @Type(() => Number)
  @IsInt()
  @IsOptional()
  take: number = 10;

  @ApiProperty({
    required: false,
    example: 'Lorem Ipsum',
  })
  @IsString()
  @IsOptional()
  readonly q: string = '';

  private relations: string[] = [];

  getRelations(): string[] {
    return this.relations;
  }

  setRelations(relations: string[]): void {
    this.relations = relations;
  }

  private searchFields: readonly string[] = [];
  private sortableFields: readonly string[] = [];

  readonly skip: number = 0;

  readonly whereCondition: string = '';

  readonly whereParameter: any = {};

  getSkip(): number {
    return 0;
  }

  getOrderField(): string {
    if (this.sortableFields && this.sortableFields.includes(this.sortBy)) {
      return this.sortBy;
    }
    return OrderFieldEnum.CREATED_AT;
  }

  getOrderDirection(): OrderDirectionEnum {
    return this.sortOrder;
  }

  getPage(): number {
    return this?.page || 0;
  }

  getTake() {
    return this?.take || 0;
  }

  getWhereCondition(): string {
    return this?.whereCondition || '';
  }

  getWhereParameter(): any {
    return this.whereParameter;
  }

  setTake(take: number): void {
    this.take = take;
  }

  getSearchTerm(): string {
    return this.q;
  }

  setSearchTerm(searchTerm: string): void {
    (this as any).q = searchTerm;
  }

  getSearchFields(): readonly string[] {
    return this.searchFields;
  }

  setSearchFields(searchFields: readonly string[]): void {
    this.searchFields = searchFields;
  }

  getSortableFields(): readonly string[] {
    return this.sortableFields;
  }

  setSortableFields(sortableFields: readonly string[]): void {
    this.sortableFields = sortableFields;
  }
}

export function CreatePaginationDto(
  sortableFields: readonly string[],
  paginationDto?: PaginationDtoConstructor,
): PaginationDtoConstructor {
  const BaseDto = paginationDto ?? PaginationDto;

  class DynamicPaginationDto extends BaseDto {
    @ApiProperty({
      name: 'sortBy',
      default: OrderFieldEnum.CREATED_AT,
      enum: sortableFields || [],
      required: false,
    })
    readonly sortBy: string = OrderFieldEnum.CREATED_AT;
  }

  return DynamicPaginationDto;
}
