import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SwaggerConfigServiceInterface } from '../../../domain/config/swagger/swagger-config-service.interface.js';

@Injectable()
export class SwaggerConfigService implements SwaggerConfigServiceInterface {
  constructor(private configService: ConfigService) {}

  getPath(): string {
    return this.configService.get<string>('SWAGGER_PATH', 'docs');
  }

  getDescription(): string {
    return this.configService.get<string>(
      'SWAGGER_DESCRIPTION',
      'App Description',
    );
  }

  getTermsOfService(): string {
    return this.configService.get<string>(
      'SWAGGER_TERMS_OF_SERVICE',
      'App Terms Of Service',
    );
  }

  getTitle(): string {
    return this.configService.get<string>('SWAGGER_TITLE', 'App Title');
  }

  getVersion(): string {
    return this.configService.get<string>('SWAGGER_VERSION', 'v1.0.0');
  }
}
