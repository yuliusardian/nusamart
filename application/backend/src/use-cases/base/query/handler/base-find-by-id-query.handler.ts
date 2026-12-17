import { RepositoryInterface } from '../../../../domain/repositories/repository.interface.js';
import { ModelInterface } from '../../../../domain/model/model.interface.js';
import { FindByIdDtoInterface } from '../../../../domain/dto/http/request/find-by-id.dto.interface.js';

export abstract class BaseFindByIdQueryHandler<Q extends FindByIdDtoInterface> {
  protected constructor(protected repositoryInterface: RepositoryInterface) {}

  async execute(query: Q): Promise<ModelInterface | null> {
    return await this.repositoryInterface.findById(
      query.getId(),
      query.getRelations(),
    );
  }
}
