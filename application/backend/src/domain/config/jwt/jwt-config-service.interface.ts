/**
 * @description JWT Configuration
 */
export interface JwtConfigServiceInterface {
  getAlgorithm(): string;
  getJwtExpirationTime(): string;
  getJwtRefreshExpirationTime(): string;
  getJwtRefreshSecret(): string;
  getJwtSecret(): string;
}
