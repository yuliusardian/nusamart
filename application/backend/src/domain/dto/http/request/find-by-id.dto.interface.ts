import { IQuery } from '@nestjs/cqrs';

export interface FindByIdDtoInterface extends IQuery {
  getId(): string;
  getRelations(): string[];
}
