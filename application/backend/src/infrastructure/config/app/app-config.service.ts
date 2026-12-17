import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfigEnvironmentEnum } from '../../../domain/enums/app-config-environment.enum.js';
import type { AppConfigServiceInterface } from '../../../domain/config/app/app-config-service.interface.js';

@Injectable()
export class AppConfigService implements AppConfigServiceInterface {
  constructor(private configService: ConfigService) {}

  getEnvironment(): string {
    return this.configService
      .get<string>('APP_ENVIRONMENT', AppConfigEnvironmentEnum.PRODUCTION)
      .toLowerCase();
  }

  getApplicationName(): string {
    return this.configService.get<string>('APP_NAME', 'APP_NAME');
  }

  getPort(): number {
    return this.configService.get<number>('APP_PORT', 4000);
  }

  getBypassLogin(): boolean {
    return this.configService.get<boolean>('APP_BYPASS_LOGIN', false);
  }

  getBypassModulePermissions(): boolean {
    return this.configService.get<boolean>(
      'APP_BYPASS_MODULE_PERMISSIONS',
      false,
    );
  }
}
