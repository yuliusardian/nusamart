/**
 * @description Database configuration
 */
export interface DbConfigServiceInterface {
  /**
   * Database type.
   */
  getType(): string;

  /**
   * Database host.
   */
  getHost(): string;

  /**
   * Database host port.
   */
  getPort(): number;

  /**
   * Database username.
   */
  getUserName(): string;

  /**
   * Database password.
   */
  getPassword(): string;

  /**
   * Database name.
   */
  getName(): string;

  /**
   * Database scheme to connect to.
   */
  getSchema(): string;

  /**
   * Number of times to retry connecting
   * Default: 10
   */
  getRetryAttempts(): number;

  /**
   * Delay between connection retry attempts (ms)
   * Default: 3000
   */
  getRetryDelay(): number;

  /**
   * Indicates if database schema should be auto created on every application launch.
   * Be careful with this option and don't use this in production - otherwise you can lose production data.
   * This option is useful during debug and development.
   * Alternative to it, you can use CLI and run schema:sync command.
   *
   * Note that for MongoDB database it does not create schema, because MongoDB is schemaless.
   * Instead, it syncs just by creating indices.
   */
  isSync(): boolean;

  /**
   * Logging options.
   */
  isLogging(): boolean;

  /**
   * If `true`, entities will be loaded automatically.
   */
  isAutoLoadEntities(): boolean;

  /**
   * Allows to set up cache options.
   */
  isCache(): boolean;
}
