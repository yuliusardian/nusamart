import { UnauthorizedException } from '@nestjs/common';
import type { IAuthTokenService } from '../../domain/auth/auth-token.service.interface.js';
import type { AuthLoginDtoInterface } from '../../domain/dto/http/request/auth/auth-login.dto.interface.js';
import type { BcryptServiceInterface } from '../../domain/encryption/bcrypt-service.interface.js';
import {
  ROLE_PERMISSIONS,
  UserRoleEnum,
} from '../../domain/enums/module-permissions.enum.js';
import type { StoreRepositoryInterface } from '../../domain/repositories/store/store.repository.interface.js';
import type { UserRepositoryInterface } from '../../domain/repositories/user/user.repository.interface.js';
import type { UseCasesInterface } from '../../domain/use-cases/use-cases.interface.js';

export interface AuthUserProfile {
  id: string;
  username: string;
  fullName: string;
  role: UserRoleEnum;
  storeId: string | null;
  storeName: string | null;
  timezone: string | null;
}

export interface AuthLoginResponse {
  accessToken: string;
  user: AuthUserProfile;
}

export class AuthLoginUseCases implements UseCasesInterface {
  constructor(
    private readonly userRepository: UserRepositoryInterface,
    private readonly storeRepository: StoreRepositoryInterface,
    private readonly bcryptService: BcryptServiceInterface,
    private readonly authService: IAuthTokenService,
  ) {}

  async execute(
    authLoginRequest: AuthLoginDtoInterface,
  ): Promise<AuthLoginResponse> {
    const identifier = authLoginRequest.getIdentifier().trim();
    const password = authLoginRequest.getPassword?.() ?? '';

    if (!identifier || !password) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const user = await this.userRepository.findByUsernameOrEmail(identifier);
    if (!user || !user.getIsActive()) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const validPassword = await this.bcryptService.compare(
      password,
      user.getPassword(),
    );
    if (!validPassword) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const role = user.getRole();
    const storeId = user.getStoreId();
    const store = storeId
      ? await this.storeRepository.findByStoreId(storeId)
      : null;

    const permissions = ROLE_PERMISSIONS[role] ?? [];
    const accessToken = await this.authService.generateToken({
      sub: user.getId(),
      username: user.getUsername(),
      fullName: user.getName(),
      role,
      roles: [role],
      permissions,
      storeId,
      storeName: store?.storeName ?? null,
      timezone: store?.timezone ?? null,
    });

    return {
      accessToken,
      user: {
        id: user.getId(),
        username: user.getUsername(),
        fullName: user.getName(),
        role,
        storeId,
        storeName: store?.storeName ?? null,
        timezone: store?.timezone ?? null,
      },
    };
  }
}
