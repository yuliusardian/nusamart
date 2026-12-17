import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DbConfigService } from './db/db-config.service.js';
import { ExternalDbConfigService } from './db/external-db-config.service.js';
import { AppConfigService } from './app/app-config.service.js';
import { SwaggerConfigService } from './swagger/swagger-config.service.js';
import { BcryptConfigService } from './bcrypt/bcrypt-config.service.js';
import { JwtConfigService } from './jwt/jwt-config.service.js';
import { AuthConfigService } from './auth/auth-config.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: [
        './.env.production',
        './.env.staging',
        './.env.local',
        './.env',
      ],
      ignoreEnvFile: false,
      isGlobal: true,
      cache: true,
    }),
  ],
  providers: [
    DbConfigService,
    ExternalDbConfigService,
    AppConfigService,
    SwaggerConfigService,
    BcryptConfigService,
    JwtConfigService,
    AuthConfigService,
  ],
  exports: [
    DbConfigService,
    ExternalDbConfigService,
    AppConfigService,
    SwaggerConfigService,
    BcryptConfigService,
    JwtConfigService,
    AuthConfigService,
  ],
})
export class EnvironmentConfigModule {}
