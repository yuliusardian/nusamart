import { UpdateDtoInterface } from '../../../../domain/dto/http/request/update.dto.interface.js';

export class UpdateDto implements UpdateDtoInterface {
  public id: string;

  getId(): string {
    return this.id;
  }

  setId(id: string): void {
    this.id = id;
  }
}
