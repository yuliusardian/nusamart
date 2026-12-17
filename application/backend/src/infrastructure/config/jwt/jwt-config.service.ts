import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Algorithm } from 'jsonwebtoken';
import type { JwtConfigServiceInterface } from '../../../domain/config/jwt/jwt-config-service.interface.js';
import type { StringValue } from 'ms';

@Injectable()
export class JwtConfigService implements JwtConfigServiceInterface {
  constructor(private configService: ConfigService) {}

  getJwtSecret(): string {
    return this.configService.get<string>('JWT_SECRET', 'CHANGE_WITH_YOURS');
  }

  getAlgorithm(): string {
    return this.configService.get<Algorithm>('JWT_ALGORITHM', 'HS512');
  }

  getJwtExpirationTime(): StringValue {
    return this.configService.get<StringValue>('JWT_EXPIRATION_TIME', '24h');
  }

  getJwtRefreshSecret(): string {
    return this.configService.get<string>(
      'JWT_REFRESH_TOKEN_SECRET',
      'SuperSecretToken',
    );
  }

  getJwtRefreshExpirationTime(): string {
    return this.configService.get<string>(
      'JWT_REFRESH_TOKEN_EXPIRATION_TIME',
      '2000',
    );
  }
}
