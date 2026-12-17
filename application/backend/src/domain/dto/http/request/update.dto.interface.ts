import { ICommand } from '@nestjs/cqrs';

export interface UpdateDtoInterface extends ICommand {
  setId(id: string): void;
  getId(): string;
}
