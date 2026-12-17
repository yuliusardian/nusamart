/**
 * Abstract contract for any token-based auth strategy (JWT, PASETO, etc.).
 * All consumers should depend on this interface via the AUTH_SERVICE token,
 * never on a concrete implementation directly.
 */
export interface IAuthTokenService {
  /**
   * Generates a signed/encrypted auth token from the given payload.
   * @param payload - Arbitrary key-value claims to embed in the token
   * @returns A serialized token string
   */
  generateToken(payload: Record<string, unknown>): Promise<string>;

  /**
   * Verifies the token's integrity and returns the decoded payload.
   * Throws UnauthorizedException if the token is invalid or expired.
   * @param token - Raw token string (without "Bearer " prefix)
   */
  verifyToken(token: string): Promise<Record<string, unknown>>;
}

/**
 * NestJS DI injection token for IAuthTokenService.
 * Use @Inject(AUTH_SERVICE) in any guard or service that needs auth.
 */
export const AUTH_SERVICE = Symbol('AUTH_SERVICE');
