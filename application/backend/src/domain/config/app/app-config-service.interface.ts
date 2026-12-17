/**
 * @description Application configuration
 */
export interface AppConfigServiceInterface {
  /**
   * Application environment
   * Default: local
   */
  getEnvironment(): string;

  /**
   * Application port
   * Default: 3000
   */
  getPort(): number;

  getBypassLogin(): boolean;

  getBypassModulePermissions(): boolean;
}
