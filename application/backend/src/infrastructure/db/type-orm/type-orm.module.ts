import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule as TypeOrmModuleParent } from '@nestjs/typeorm';
import { EnvironmentConfigModule } from '../../config/environment-config.module.js';
import { DbConfigService } from '../../config/db/db-config.service.js';
import { TypeOrmOptions } from './type-orm.options.js';
import { AuditSubscriber } from './subscriber/audit.subscriber.js';
import { addTransactionalDataSource } from 'typeorm-transactional';
import { DataSource } from 'typeorm';

@Module({
  imports: [
    TypeOrmModuleParent.forRootAsync({
      imports: [EnvironmentConfigModule],
      inject: [DbConfigService],
      useFactory: TypeOrmOptions,
      dataSourceFactory: async (options) => {
        if (!options) {
          throw new Error('Invalid options passed');
        }
        return addTransactionalDataSource(new DataSource(options));
      },
    }),
  ],
  providers: [AuditSubscriber],
})
export class TypeOrmModule implements OnModuleInit {
  private readonly logger = new Logger('TypeOrmModule');

  constructor() {}

  async onModuleInit() {
    this.logger.log('OnModuleInit');
  }
}
