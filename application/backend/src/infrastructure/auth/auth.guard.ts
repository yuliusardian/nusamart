import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { IAuthTokenService } from '../../domain/auth/auth-token.service.interface.js';
import { AUTH_SERVICE } from '../../domain/auth/auth-token.service.interface.js';

/**
 * AuthGuard is the single, strategy-agnostic HTTP guard for protected routes.
 *
 * It injects the AUTH_SERVICE token, which resolves to either JwtAuthService or
 * PasetoService depending on the AUTH_STRATEGY environment variable. Guards and
 * controllers never need to import a concrete auth implementation.
 *
 * Usage:
 *   @UseGuards(AuthGuard)
 *   @Get('protected')
 *   getProtected(@Request() req) {
 *     return req.user; // Contains the decoded token payload
 *   }
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(AUTH_SERVICE)
    private readonly authService: IAuthTokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Record<string, unknown>>();
    const headers = request['headers'] as Record<string, string> | undefined;
    const authorization = headers?.['authorization'];

    if (!authorization || !authorization.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        'Missing or malformed Authorization header. Expected: "Bearer <token>"',
      );
    }

    const token = authorization.split(' ')[1];
    // Verify the token and attach the decoded payload to the request object
    request['user'] = await this.authService.verifyToken(token);

    return true;
  }
}
