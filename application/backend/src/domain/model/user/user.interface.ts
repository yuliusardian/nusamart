import { ModelInterface } from '../model.interface.js';
import { UserRoleEnum } from '../../enums/module-permissions.enum.js';

export interface UserModelInterface extends ModelInterface {
  getId(): string;
  getEmail(): string;
  getIsActive(): boolean;
  getPassword(): string;
  getUsername(): string;
  getName(): string;
  getPhone(): string | null;
  getRole(): UserRoleEnum;
  getStoreId(): string | null;
}
