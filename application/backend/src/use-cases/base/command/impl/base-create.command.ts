import type { CreateDtoInterface } from '../../../../domain/dto/http/request/create.dto.interface.js';

export class BaseCreateCommand implements CreateDtoInterface {
  constructor(dto: Record<string, any>) {
    Object.assign(this, dto);
  }
}
