import { Global, Module } from '@nestjs/common';
import { CACHE_SERVICE } from '../../domain/cache/cache-service.interface.js';
import { EnvironmentConfigModule } from '../config/environment-config.module.js';
import { RedisCacheService } from './redis-cache.service.js';

@Global()
@Module({
  imports: [EnvironmentConfigModule],
  providers: [
    RedisCacheService,
    {
      provide: CACHE_SERVICE,
      useExisting: RedisCacheService,
    },
  ],
  exports: [CACHE_SERVICE, RedisCacheService],
})
export class CacheModule {}
