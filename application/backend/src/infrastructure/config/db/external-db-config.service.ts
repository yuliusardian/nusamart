import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ExternalDbConfigServiceInterface } from '../../../domain/config/db/external-db-config-service.interface.js';

@Injectable()
export class ExternalDbConfigService implements ExternalDbConfigServiceInterface {
  constructor(private configService: ConfigService) {}

  getType(): string {
    return this.configService.get<string>('EXTERNAL_DB_TYPE', 'postgres');
  }

  getHost(): string {
    return this.configService.get<string>('EXTERNAL_DB_HOST', 'localhost');
  }

  getPort(): number {
    return Number(this.configService.get<number>('EXTERNAL_DB_PORT', 5432));
  }

  getUserName(): string {
    return this.configService.get<string>('EXTERNAL_DB_USERNAME', 'postgres');
  }

  getPassword(): string {
    return this.configService.get<string>('EXTERNAL_DB_PASSWORD', '');
  }

  getName(): string {
    return this.configService.get<string>('EXTERNAL_DB_NAME', 'am050_henkaten');
  }

  getSchema(): string {
    return this.configService.get<string>('EXTERNAL_DB_SCHEMA', 'public');
  }

  isSyncEnabled(): boolean {
    const enabled = this.configService.get<string>(
      'REFERENCE_SYNC_ENABLED',
      'true',
    );
    return enabled.toLowerCase() === 'true';
  }

  getCronExpression(): string {
    return this.configService.get<string>(
      'REFERENCE_SYNC_CRON',
      '0 */15 * * * *',
    ); // Every 15 minutes
  }

  getOverlapMinutes(): number {
    return Number(
      this.configService.get<number>('REFERENCE_SYNC_OVERLAP_MINUTES', 5),
    );
  }
}
