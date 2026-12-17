import { RepositoryInterface } from '../../../../domain/repositories/repository.interface.js';
import { PaginationDtoInterface } from '../../../../domain/dto/http/request/pagination.dto.interface.js';
import { PaginationModelInterface } from '../../../../domain/model/pagination.model.interface.js';

export abstract class BaseFindAllQueryHandler<
  Q extends PaginationDtoInterface,
> {
  protected constructor(protected repositoryInterface: RepositoryInterface) {}

  async execute(query: Q): Promise<PaginationModelInterface> {
    return await this.repositoryInterface.pagination(
      query,
      query.getRelations(),
    );
  }
}
