import { UseCasesProxyRegisterInterface } from '../../../domain/use-cases/use-cases-proxy-register.interface.js';
import { AuthLoginUseCases } from '../../../use-cases/auth/auth-login.use-cases.js';
import { UseCasesProxy } from '../use-cases-proxy.js';
import {
  AUTH_SERVICE,
  type IAuthTokenService,
} from '../../../domain/auth/auth-token.service.interface.js';
import {
  STORE_REPOSITORY,
  type StoreRepositoryInterface,
} from '../../../domain/repositories/store/store.repository.interface.js';
import { UserRepository } from '../../repositories/user/user.repository.js';
import { BcryptService } from '../../encryption/bcrypt.service.js';

export class AuthProxyRegister implements UseCasesProxyRegisterInterface {
  registerExports() {
    return [AuthLoginUseCases.name];
  }

  registerProviders() {
    return [
      {
        inject: [UserRepository, STORE_REPOSITORY, BcryptService, AUTH_SERVICE],
        provide: AuthLoginUseCases.name,
        useFactory: (
          userRepository: UserRepository,
          storeRepository: StoreRepositoryInterface,
          bcryptService: BcryptService,
          authService: IAuthTokenService,
        ) =>
          new UseCasesProxy(
            new AuthLoginUseCases(
              userRepository,
              storeRepository,
              bcryptService,
              authService,
            ),
          ),
      },
    ];
  }
}
