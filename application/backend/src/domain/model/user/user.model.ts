import { ModelAbstract } from '../model.abstract.js';
import { UserRoleEnum } from '../../enums/module-permissions.enum.js';
import { UserModelInterface } from './user.interface.js';

export class UserModel extends ModelAbstract implements UserModelInterface {
  declare email: string;
  declare isActive: boolean;
  declare password: string;
  declare username: string;
  declare name: string;
  declare phone: string | null;
  declare role: UserRoleEnum;
  declare storeId: string | null;

  getEmail(): string {
    return this.email;
  }
  getIsActive(): boolean {
    return this.isActive;
  }
  getPassword(): string {
    return this.password;
  }
  getUsername(): string {
    return this.username;
  }
  getName(): string {
    return this.name;
  }
  getPhone(): string | null {
    return this.phone;
  }
  getRole(): UserRoleEnum {
    return this.role;
  }
  getStoreId(): string | null {
    return this.storeId;
  }
}
