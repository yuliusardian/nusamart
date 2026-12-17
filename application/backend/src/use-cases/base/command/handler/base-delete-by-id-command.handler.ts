import type { RepositoryInterface } from '../../../../domain/repositories/repository.interface.js';
import type { DeleteByIdDtoInterface } from '../../../../domain/dto/http/request/delete-by-id.dto.interface.js';
import { Transactional } from 'typeorm-transactional';
import { RepositoryOnDeleteInterface } from '../../../../domain/model/repository.on.delete.interface.js';

export class BaseDeleteByIdCommandHandler<C extends DeleteByIdDtoInterface> {
  protected constructor(protected repositoryInterface: RepositoryInterface) {}

  @Transactional()
  async execute(command: C): Promise<RepositoryOnDeleteInterface> {
    return await this.repositoryInterface.delete(command.getId());
  }
}
