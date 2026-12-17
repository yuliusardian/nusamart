import type { RepositoryInterface } from '../../../../domain/repositories/repository.interface.js';
import type { CreateDtoInterface } from '../../../../domain/dto/http/request/create.dto.interface.js';
import { Transactional } from 'typeorm-transactional';
import type { RepositoryOnCreateInterface } from '../../../../domain/model/repository.on.create.interface.js';

export class BaseCreateCommandHandler<C extends CreateDtoInterface> {
  protected constructor(protected repositoryInterface: RepositoryInterface) {}

  @Transactional()
  async execute(command: C): Promise<RepositoryOnCreateInterface> {
    return await this.repositoryInterface.create(command);
  }
}
