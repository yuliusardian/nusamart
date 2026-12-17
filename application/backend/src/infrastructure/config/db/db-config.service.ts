import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DbConfigServiceInterface } from '../../../domain/config/db/db-config-service.interface.js';

@Injectable()
export class DbConfigService implements DbConfigServiceInterface {
  constructor(private configService: ConfigService) {}

  /**
   * @inheritDoc
   */
  getType(): string {
    return this.configService.get<string>('DB_TYPE', 'postgres');
  }

  /**
   * @inheritDoc
   */
  getHost(): string {
    return this.configService.get<string>('DB_HOST', 'localhost');
  }

  /**
   * @inheritDoc
   */
  getPort(): number {
    return Number(this.configService.get<number>('DB_PORT', 5432));
  }

  /**
   * @inheritDoc
   */
  getUserName(): string {
    return this.configService.get<string>('DB_USERNAME', 'postgres');
  }

  /**
   * @inheritDoc
   */
  getPassword(): string {
    return this.configService.get<string>('DB_PASSWORD', '');
  }

  /**
   * @inheritDoc
   */
  getName(): string {
    return this.configService.get<string>('DB_NAME', 'nusamart');
  }

  /**
   * @inheritDoc
   */
  getSchema(): string {
    return this.configService.get<string>('DB_SCHEMA', 'public');
  }

  /**
   * @inheritDoc
   */
  getRetryAttempts(): number {
    return Number(this.configService.get<number>('DB_RETRY_ATTEMPTS', 10));
  }

  /**
   * @inheritDoc
   */
  getRetryDelay(): number {
    return Number(this.configService.get<number>('DB_RETRY_DELAY', 3000));
  }

  /**
   * @inheritDoc
   */
  isSync(): boolean {
    const isSync = this.configService.get<string>('DB_IS_SYNC', 'false');
    return isSync.toLowerCase() === 'true';
  }

  /**
   * @inheritDoc
   */
  isLogging(): boolean {
    const isLogging = this.configService.get<string>('DB_IS_LOGGING', 'false');
    return isLogging.toLowerCase() === 'true';
  }

  /**
   * @inheritDoc
   */
  isAutoLoadEntities(): boolean {
    const isAutoLoadEntities = this.configService.get<string>(
      'DB_IS_AUTO_LOAD_ENTITIES',
      'false',
    );
    return isAutoLoadEntities.toLowerCase() === 'true';
  }

  /**
   * @inheritDoc
   */
  isCache(): boolean {
    const isCache = this.configService.get<string>('DB_IS_CACHE', 'false');
    return isCache.toLowerCase() === 'true';
  }
}
