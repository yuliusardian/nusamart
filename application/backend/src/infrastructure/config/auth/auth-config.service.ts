import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthConfigServiceInterface } from '../../../domain/config/auth/auth-config-service.interface.js';

/**
 * AuthConfigService reads all auth-related configuration from the .env file
 * via NestJS ConfigService. It follows the same pattern as other config services
 * in this project (DbConfigService, JwtConfigService, etc.).
 *
 * Required .env variables:
 *   AUTH_STRATEGY       - "jwt" or "paseto" (default: "paseto")
 *   JWT_SECRET          - HS256 signing secret (min 32 chars)
 *   JWT_EXPIRATION_TIME - Token lifetime, e.g. "1h", "7d" (default: "24h")
 *   PASETO_SECRET_KEY   - 64-char hex string (32 bytes). Generate: openssl rand -hex 32
 */
@Injectable()
export class AuthConfigService implements AuthConfigServiceInterface {
  constructor(private readonly configService: ConfigService) {}

  /**
   * The active auth strategy. Defaults to "paseto" if not set.
   * Throws on invalid values so misconfiguration is caught at startup.
   */
  getAuthStrategy(): 'jwt' | 'paseto' {
    const strategy = this.configService
      .get<string>('AUTH_STRATEGY', 'paseto')
      .toLowerCase();
    if (strategy !== 'jwt' && strategy !== 'paseto') {
      throw new Error(
        `Invalid AUTH_STRATEGY "${strategy}". Must be "jwt" or "paseto".`,
      );
    }
    return strategy as 'jwt' | 'paseto';
  }

  /**
   * HS256 shared secret for JWT. Minimum 32 characters recommended.
   */
  getJwtSecret(): string {
    return this.configService.get<string>('JWT_SECRET', 'CHANGE_WITH_YOURS');
  }

  /**
   * JWT token expiry duration string. Defaults to "24h".
   */
  getJwtExpirationTime(): string {
    return this.configService.get<string>('JWT_EXPIRATION_TIME', '24h');
  }

  /**
   * 64-character hex-encoded 32-byte key for PASETO v3.local symmetric encryption.
   * Throws on startup if the key is missing or has the wrong length.
   */
  getPasetoSecretKeyHex(): string {
    const key = this.configService.get<string>('PASETO_SECRET_KEY', '');
    if (!key) {
      throw new Error('PASETO_SECRET_KEY environment variable is not set.');
    }
    if (key.length !== 64) {
      throw new Error(
        'PASETO_SECRET_KEY must be a 64-character hex string (32 bytes). ' +
          'Generate one with: openssl rand -hex 32',
      );
    }
    return key;
  }
}
