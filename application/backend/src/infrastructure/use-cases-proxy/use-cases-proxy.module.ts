import { DynamicModule, Module, Provider } from '@nestjs/common';

import { UseCasesProxyRegisterInterface } from '../../domain/use-cases/use-cases-proxy-register.interface.js';
import { AuthProxyRegister } from './register/auth.proxy-register.js';
import { SalesProxyRegister } from './register/sales.proxy-register.js';
import { AuthModule } from '../auth/auth.module.js';
import { CacheModule } from '../cache/cache.module.js';
import { RepositoriesModule } from '../repositories/repositories.module.js';
import { EnvironmentConfigModule } from '../config/environment-config.module.js';
import { BcryptModule } from '../encryption/bcrypt.module.js';

@Module({
  imports: [
    AuthModule,
    CacheModule,
    RepositoriesModule,
    EnvironmentConfigModule,
    BcryptModule,
  ],
})
export class UseCasesProxyModule {
  private static useCasesRegisterList: UseCasesProxyRegisterInterface[] = [
    new AuthProxyRegister(),
    new SalesProxyRegister(),
  ];

  private static providerList: Provider[] = [];

  private static exportList: string[] = [];

  static register(): DynamicModule {
    this.registerList();

    return {
      module: UseCasesProxyModule,
      providers: this.providerList,
      exports: this.exportList,
    };
  }

  static registerList() {
    if (this?.exportList === undefined) return;

    if (this?.exportList.length > 0 && this.providerList.length > 0) {
      return;
    }

    this.useCasesRegisterList.forEach(
      (value: UseCasesProxyRegisterInterface) => {
        this.registerExportList(value);
        this.registerProviderList(value);
      },
    );
  }

  private static registerProviderList(
    useCases: UseCasesProxyRegisterInterface,
  ) {
    const providers: Provider[] = useCases.registerProviders();
    for (let i = 0; i < providers.length; i++) {
      this?.providerList.push(providers[i]);
    }
  }

  private static registerExportList(useCases: UseCasesProxyRegisterInterface) {
    const exports: string[] = useCases.registerExports();
    for (let i = 0; i < exports.length; i++) {
      this?.exportList.push(exports[i]);
    }
  }
}
