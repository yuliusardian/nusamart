import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DAILY_SALES_REPOSITORY } from '../../domain/repositories/daily-sales/daily-sales.repository.interface.js';
import { STORE_REPOSITORY } from '../../domain/repositories/store/store.repository.interface.js';
import { REVENUE_CALCULATOR_SERVICE } from '../../domain/services/revenue-calculator.service.interface.js';
import { RevenueCalculatorService } from '../../domain/services/revenue-calculator.service.js';
import { DailySalesChangeEntity } from '../entity/daily-sales-change/daily-sales-change.entity.js';
import { DailySalesEntity } from '../entity/daily-sales/daily-sales.entity.js';
import { IngestionRunEntity } from '../entity/ingestion-run/ingestion-run.entity.js';
import { OnlineEventEntity } from '../entity/online-event/online-event.entity.js';
import { PosLineEntity } from '../entity/pos-line/pos-line.entity.js';
import { StoreEntity } from '../entity/store/store.entity.js';
import { UserEntity } from '../entity/user/user.entity.js';
import { DailySalesRepository } from './daily-sales/daily-sales.repository.js';
import { StoreRepository } from './store/store.repository.js';
import { UserRepository } from './user/user.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserEntity,
      StoreEntity,
      PosLineEntity,
      OnlineEventEntity,
      DailySalesEntity,
      IngestionRunEntity,
      DailySalesChangeEntity,
    ]),
  ],
  providers: [
    UserRepository,
    StoreRepository,
    DailySalesRepository,
    {
      provide: STORE_REPOSITORY,
      useExisting: StoreRepository,
    },
    {
      provide: DAILY_SALES_REPOSITORY,
      useExisting: DailySalesRepository,
    },
    {
      provide: REVENUE_CALCULATOR_SERVICE,
      useFactory: () => new RevenueCalculatorService(),
    },
  ],
  exports: [
    UserRepository,
    StoreRepository,
    DailySalesRepository,
    STORE_REPOSITORY,
    DAILY_SALES_REPOSITORY,
    REVENUE_CALCULATOR_SERVICE,
  ],
})
export class RepositoriesModule {}
