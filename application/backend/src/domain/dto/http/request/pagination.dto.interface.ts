import { OrderDirectionEnum } from '../../../enums/order-direction.enum.js';
import { IQuery } from '@nestjs/cqrs';

export interface PaginationDtoInterface extends IQuery {
  getOrderField(): string;

  getOrderDirection(): OrderDirectionEnum;

  getPage(): number;

  getSkip(): number;

  getTake(): number;

  getWhereCondition(): string;

  getWhereParameter(): any;
  setTake(take: number): void;

  getSearchTerm(): string;
  setSearchTerm(searchTerm: string): void;

  getSearchFields(): readonly string[];
  setSearchFields(searchFields: readonly string[]): void;

  getSortableFields(): readonly string[];
  setSortableFields(sortableFields: readonly string[]): void;

  getRelations(): string[];
  setRelations(relations: string[]): void;
}
