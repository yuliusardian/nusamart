import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { AuthModule } from '../auth/auth.module.js';
import { RepositoriesModule } from '../repositories/repositories.module.js';
import { UseCasesProxyModule } from '../use-cases-proxy/use-cases-proxy.module.js';
import { AuthController } from './auth/auth.controller.js';
import { HealthController } from './health/health.controller.js';
import { SalesController } from './sales/sales.controller.js';
import { StoresController } from './stores/stores.controller.js';

@Module({
  imports: [
    UseCasesProxyModule.register(),
    TerminusModule,
    RepositoriesModule,
    AuthModule,
  ],
  controllers: [
    AuthController,
    StoresController,
    SalesController,
    HealthController,
  ],
})
export class ControllersModule {}
