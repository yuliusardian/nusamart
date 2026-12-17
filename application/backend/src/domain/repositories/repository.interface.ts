import type { ModelInterface } from '../model/model.interface.js';
import type { PaginationModelInterface } from '../model/pagination.model.interface.js';
import type { RepositoryOnCreateInterface } from '../model/repository.on.create.interface.js';
import type { RepositoryOnUpdateInterface } from '../model/repository.on.update.interface.js';
import type { RepositoryOnDeleteInterface } from '../model/repository.on.delete.interface.js';
import type { PaginationDtoInterface } from '../dto/http/request/pagination.dto.interface.js';

/**
 * @description Repository interface
 */
export interface RepositoryInterface {
  create(
    model: Omit<ModelInterface, 'id'>,
  ): Promise<RepositoryOnCreateInterface>;
  findById(id: string, relations?: string[]): Promise<ModelInterface | null>;

  pagination(
    dto: PaginationDtoInterface,
    relations?: string[],
  ): Promise<PaginationModelInterface>;

  update(
    id: string,
    data: Omit<ModelInterface, 'id'>,
  ): Promise<RepositoryOnUpdateInterface>;

  delete(id: string): Promise<RepositoryOnDeleteInterface>;
}
