import { OrderDirectionEnum } from '../../../../domain/enums/order-direction.enum.js';
import { PaginationDtoInterface } from '../../../../domain/dto/http/request/pagination.dto.interface.js';
import { OrderFieldEnum } from '../../../../domain/enums/order-field.enum.js';

export class BaseFindAllQuery implements PaginationDtoInterface {
  public sortBy: string;
  public sortOrder: OrderDirectionEnum;
  public page: number;
  public take: number;
  public q: string = '';
  private searchFields: readonly string[] = [];
  private sortableFields: readonly string[] = [];

  readonly skip: number = 0;
  readonly whereCondition: string = '';
  readonly whereParameter: any = {};

  constructor(dto: Record<string, any>, relations: string[] = []) {
    Object.assign(this, dto);
    this.relations = relations;
  }

  getOrderDirection(): OrderDirectionEnum {
    return this.sortOrder;
  }

  getOrderField(): string {
    if (this.sortableFields && this.sortableFields.includes(this.sortBy)) {
      return this.sortBy;
    }
    return OrderFieldEnum.CREATED_AT;
  }

  getPage(): number {
    return this.page;
  }

  getSkip(): number {
    return this.skip;
  }

  getTake(): number {
    return this.take;
  }

  getWhereCondition(): string {
    return this.whereCondition;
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
    this.q = searchTerm;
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

  private relations: string[] = [];

  getRelations(): string[] {
    return this.relations;
  }

  setRelations(relations: string[]): void {
    this.relations = relations;
  }
}
