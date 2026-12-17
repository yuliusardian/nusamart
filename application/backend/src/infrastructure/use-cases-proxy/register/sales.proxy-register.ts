import { UseCasesProxyRegisterInterface } from '../../../domain/use-cases/use-cases-proxy-register.interface.js';
import {
  CACHE_SERVICE,
  type CacheServiceInterface,
} from '../../../domain/cache/cache-service.interface.js';
import {
  DAILY_SALES_REPOSITORY,
  type DailySalesRepositoryInterface,
} from '../../../domain/repositories/daily-sales/daily-sales.repository.interface.js';
import {
  STORE_REPOSITORY,
  type StoreRepositoryInterface,
} from '../../../domain/repositories/store/store.repository.interface.js';
import {
  REVENUE_CALCULATOR_SERVICE,
  type RevenueCalculatorServiceInterface,
} from '../../../domain/services/revenue-calculator.service.interface.js';
import { ExportDailySalesUseCases } from '../../../use-cases/sales/export-daily-sales.use-cases.js';
import { GetDailySalesUseCases } from '../../../use-cases/sales/get-daily-sales.use-cases.js';
import { ListStoresUseCases } from '../../../use-cases/store/list-stores.use-cases.js';
import { UseCasesProxy } from '../use-cases-proxy.js';

export class SalesProxyRegister implements UseCasesProxyRegisterInterface {
  registerExports() {
    return [
      GetDailySalesUseCases.name,
      ExportDailySalesUseCases.name,
      ListStoresUseCases.name,
    ];
  }

  registerProviders() {
    return [
      {
        inject: [DAILY_SALES_REPOSITORY, CACHE_SERVICE],
        provide: GetDailySalesUseCases.name,
        useFactory: (
          dailySalesRepo: DailySalesRepositoryInterface,
          cacheService: CacheServiceInterface,
        ) =>
          new UseCasesProxy(
            new GetDailySalesUseCases(dailySalesRepo, cacheService),
          ),
      },
      {
        inject: [DAILY_SALES_REPOSITORY, REVENUE_CALCULATOR_SERVICE],
        provide: ExportDailySalesUseCases.name,
        useFactory: (
          dailySalesRepo: DailySalesRepositoryInterface,
          revenueCalculator: RevenueCalculatorServiceInterface,
        ) =>
          new UseCasesProxy(
            new ExportDailySalesUseCases(dailySalesRepo, revenueCalculator),
          ),
      },
      {
        inject: [STORE_REPOSITORY, CACHE_SERVICE],
        provide: ListStoresUseCases.name,
        useFactory: (
          storeRepo: StoreRepositoryInterface,
          cacheService: CacheServiceInterface,
        ) => new UseCasesProxy(new ListStoresUseCases(storeRepo, cacheService)),
      },
    ];
  }
}
