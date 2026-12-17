import { RepositoryInterface } from '../repository.interface.js';
import { UserModelInterface } from '../../model/user/user.interface.js';

export interface UserRepositoryInterface extends RepositoryInterface {
  findByUsernameOrEmail(identifier: string): Promise<UserModelInterface | null>;
  findWithRolesAndPermissions(id: string): Promise<UserModelInterface | null>;
  isActive(id: string): Promise<boolean>;
}
