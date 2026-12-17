import { ICommand } from '@nestjs/cqrs';

export interface DeleteByIdDtoInterface extends ICommand {
  getId(): string;
}
