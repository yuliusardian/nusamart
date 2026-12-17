import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CqrsModule } from '@nestjs/cqrs';
import { ClsModule } from 'nestjs-cls';
import { AuthModule } from './infrastructure/auth/auth.module.js';
import { CacheModule } from './infrastructure/cache/cache.module.js';
import { ControllersModule } from './infrastructure/controllers/controllers.module.js';
import { TypeOrmModule } from './infrastructure/db/type-orm/type-orm.module.js';
import { AuthGuard } from './infrastructure/guards/auth.guard.js';
import { ModulePermissionsGuard } from './infrastructure/guards/module-permissions.guard.js';
import { LoggerModule } from './infrastructure/logger/logger.module.js';
import { RepositoriesModule } from './infrastructure/repositories/repositories.module.js';
import { SchedulerModule } from './infrastructure/scheduler/scheduler.module.js';
import { UseCasesProxyModule } from './infrastructure/use-cases-proxy/use-cases-proxy.module.js';
import { WebsocketModule } from './infrastructure/websocket/websocket.module.js';

@Module({
  imports: [
    ClsModule.forRoot({
      global: true,
      middleware: { mount: true },
    }),
    TypeOrmModule,
    CacheModule,
    UseCasesProxyModule.register(),
    ControllersModule,
    SchedulerModule,
    CqrsModule,
    AuthModule,
    LoggerModule,
    RepositoriesModule,
    WebsocketModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ModulePermissionsGuard,
    },
  ],
})
export class AppModule {}
