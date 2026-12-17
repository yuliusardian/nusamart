/**
 * Domain interface for auth configuration.
 * Implemented by AuthConfigService in the infrastructure layer.
 */
export interface AuthConfigServiceInterface {
  /**
   * The active auth strategy: "jwt" or "paseto".
   * Reads from AUTH_STRATEGY env var. Defaults to "paseto".
   */
  getAuthStrategy(): 'jwt' | 'paseto';

  /**
   * HS256 secret for JWT signing. Reads from JWT_SECRET env var.
   */
  getJwtSecret(): string;

  /**
   * JWT token expiry. Reads from JWT_EXPIRATION_TIME env var. Defaults to "24h".
   */
  getJwtExpirationTime(): string;

  /**
   * Hex-encoded 32-byte key for PASETO v3.local.
   * Reads from PASETO_SECRET_KEY env var (64-char hex string).
   * Generate: openssl rand -hex 32
   */
  getPasetoSecretKeyHex(): string;
}
