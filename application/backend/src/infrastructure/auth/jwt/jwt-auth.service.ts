import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { IAuthTokenService } from '../../../domain/auth/auth-token.service.interface.js';

/**
 * JWT auth strategy using HS256 (HMAC-SHA256 / HS512) symmetric signing.
 *
 * - generateToken: Signs a payload with JWT_SECRET and JWT_EXPIRATION_TIME.
 * - verifyToken: Verifies signature and expiry; throws 401 on failure.
 *
 * The JwtService is configured in AuthModule via JwtModule.registerAsync,
 * using the secret and expiry from AuthConfigService.
 */
@Injectable()
export class JwtAuthService implements IAuthTokenService {
  constructor(private readonly jwtService: JwtService) {}

  async generateToken(payload: Record<string, unknown>): Promise<string> {
    return this.jwtService.signAsync(payload);
  }

  async verifyToken(token: string): Promise<Record<string, unknown>> {
    try {
      return await this.jwtService.verifyAsync<Record<string, unknown>>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired JWT token.');
    }
  }
}
