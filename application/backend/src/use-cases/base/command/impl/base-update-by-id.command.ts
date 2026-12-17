import type { UpdateByIdDtoInterface } from '../../../../domain/dto/http/request/update-by-id.dto.interface.js';

export class BaseUpdateByIdCommand implements UpdateByIdDtoInterface {
  public id: string;

  constructor(dto: Record<string, any>) {
    Object.assign(this, dto);
  }

  getId(): string {
    return this.id;
  }

  setId(id: string): void {
    this.id = id;
  }
}
