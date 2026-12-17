import type { FindByIdDtoInterface } from '../../../../domain/dto/http/request/find-by-id.dto.interface.js';

export class BaseFindByIdQuery implements FindByIdDtoInterface {
  public readonly id: string;
  private readonly relations: string[];

  constructor(dto: Record<string, any>, relations: string[] = []) {
    Object.assign(this, dto);
    this.relations = relations;
  }

  getId(): string {
    return this.id;
  }

  getRelations(): string[] {
    return this.relations;
  }
}
