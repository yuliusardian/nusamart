import type { DeleteByIdDtoInterface } from '../../../../domain/dto/http/request/delete-by-id.dto.interface.js';

export class BaseDeleteByIdCommand implements DeleteByIdDtoInterface {
  public readonly id: string;

  constructor(dto: Record<string, any>) {
    Object.assign(this, dto);
  }

  getId(): string {
    return this.id;
  }
}
