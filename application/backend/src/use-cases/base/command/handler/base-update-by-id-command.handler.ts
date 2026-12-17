import type { RepositoryInterface } from '../../../../domain/repositories/repository.interface.js';
import type { UpdateDtoInterface } from '../../../../domain/dto/http/request/update.dto.interface.js';
import { Transactional } from 'typeorm-transactional';
import { RepositoryOnUpdateInterface } from '../../../../domain/model/repository.on.update.interface.js';

export class BaseUpdateByIdCommandHandler<C extends UpdateDtoInterface> {
  protected constructor(protected repositoryInterface: RepositoryInterface) {}

  @Transactional()
  async execute(command: C): Promise<RepositoryOnUpdateInterface> {
    return await this.repositoryInterface.update(command.getId(), command);
  }
}
