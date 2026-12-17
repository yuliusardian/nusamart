import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { DbConfigServiceInterface } from '../../../domain/config/db/db-config-service.interface.js';

export const TypeOrmOptions = (
  dbConfigInterface: DbConfigServiceInterface,
): TypeOrmModuleOptions =>
  ({
    type: dbConfigInterface.getType(),
    host: dbConfigInterface.getHost(),
    port: dbConfigInterface.getPort(),
    username: dbConfigInterface.getUserName(),
    password: dbConfigInterface.getPassword(),
    database: dbConfigInterface.getName(),
    entities: [],
    migrations: [],
    subscribers: [],
    retryAttempts: dbConfigInterface.getRetryAttempts(),
    autoLoadEntities: dbConfigInterface.isAutoLoadEntities(),
    logging: dbConfigInterface.isLogging(),
    cache: dbConfigInterface.isCache(),
    synchronize: false,
  }) as TypeOrmModuleOptions;
