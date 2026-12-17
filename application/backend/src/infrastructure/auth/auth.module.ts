import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { EnvironmentConfigModule } from '../config/environment-config.module.js';
import { AuthConfigService } from '../config/auth/auth-config.service.js';
import { JwtAuthService } from './jwt/jwt-auth.service.js';
import { PasetoService } from './paseto/paseto.service.js';
import { AuthGuard } from './auth.guard.js';
import { AUTH_SERVICE } from '../../domain/auth/auth-token.service.interface.js';

/**
 * AuthModule wires together the JWT and PASETO strategies and exposes a single
 * AUTH_SERVICE token that resolves to the active strategy at runtime.
 *
 * The active strategy is selected by the AUTH_STRATEGY environment variable:
 *   AUTH_STRATEGY=jwt     → JwtAuthService (HS256/HS512 symmetric signing)
 *   AUTH_STRATEGY=paseto  → PasetoService  (v3.local symmetric encryption)  [default]
 *
 * Consumers should inject AUTH_SERVICE (not a concrete class) and use AuthGuard
 * for route protection. Neither guard nor controller needs to know which strategy
 * is active.
 *
 * @example
 * // Inject the token service into any provider:
 * constructor(@Inject(AUTH_SERVICE) private readonly auth: IAuthTokenService) {}
 *
 * // Protect routes with the unified guard:
 * @UseGuards(AuthGuard)
 */
@Module({
  imports: [
    // EnvironmentConfigModule owns ConfigModule.forRoot and exports AuthConfigService
    EnvironmentConfigModule,

    // JwtModule initialized with config from AuthConfigService
    JwtModule.registerAsync({
      imports: [EnvironmentConfigModule],
      inject: [AuthConfigService],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      useFactory: ((config: AuthConfigService) => ({
        secret: config.getJwtSecret(),
        signOptions: { expiresIn: config.getJwtExpirationTime() },
      })) as any,
    }),
  ],
  providers: [
    JwtAuthService,
    PasetoService,

    /**
     * Strategy factory: reads AUTH_STRATEGY at startup and binds the correct
     * concrete service to the AUTH_SERVICE DI token.
     * Both services are instantiated so config validation runs for both (fail-fast),
     * but only the selected one is exposed via the token.
     */
    {
      provide: AUTH_SERVICE,
      inject: [AuthConfigService, JwtAuthService, PasetoService],
      useFactory: (
        config: AuthConfigService,
        jwt: JwtAuthService,
        paseto: PasetoService,
      ) => {
        const strategy = config.getAuthStrategy();
        return strategy === 'jwt' ? jwt : paseto;
      },
    },

    AuthGuard,
  ],
  exports: [
    AUTH_SERVICE, // For services that need to generate tokens
    AuthGuard, // For controllers that protect routes
    // Note: AuthConfigService is owned by EnvironmentConfigModule (not AuthModule).
    // Any module that needs it should import EnvironmentConfigModule directly.
  ],
})
export class AuthModule {}
