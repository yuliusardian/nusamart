import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { UseCasesProxyModule } from '../use-cases-proxy/use-cases-proxy.module.js';
import { EnvironmentConfigModule } from '../config/environment-config.module.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    UseCasesProxyModule.register(),
    EnvironmentConfigModule,
  ],
  providers: [],
  exports: [],
})
export class SchedulerModule { }
