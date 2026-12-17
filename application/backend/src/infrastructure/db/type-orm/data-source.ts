import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import { DbConfigService } from '../../config/db/db-config.service.js';

/**
 * Standalone DataSource used only by the TypeORM CLI (e.g. `schema:log`, migrations).
 * The application itself uses TypeOrmModule (see type-orm.module.ts).
 */
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const dbConfig = new DbConfigService(new ConfigService());

// Resolves to both `.js` (compiled, in dist) and `.ts` (when run from source).
const entitiesGlob = join(
  import.meta.dirname,
  '../../entity/**/*.entity.{js,ts}',
)
  .split('\\')
  .join('/');

const migrationsGlob = join(import.meta.dirname, '../migrations/*.{js,ts}')
  .split('\\')
  .join('/');

// The TypeORM CLI requires exactly ONE exported DataSource instance per file.
const AppDataSource = new DataSource({
  type: dbConfig.getType() as DataSourceOptions['type'],
  host: dbConfig.getHost(),
  port: dbConfig.getPort(),
  username: dbConfig.getUserName(),
  password: dbConfig.getPassword(),
  database: dbConfig.getName(),
  entities: [entitiesGlob],
  migrations: [migrationsGlob],
  logging: dbConfig.isLogging(),
  synchronize: false,
} as DataSourceOptions);

export default AppDataSource;
