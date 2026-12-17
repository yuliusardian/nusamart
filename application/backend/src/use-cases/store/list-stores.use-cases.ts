import type { CacheServiceInterface } from '../../domain/cache/cache-service.interface.js';
import type { StoreRepositoryInterface } from '../../domain/repositories/store/store.repository.interface.js';
import type { StoreReference } from '../../domain/services/revenue-calculator.service.interface.js';
import type { UseCasesInterface } from '../../domain/use-cases/use-cases.interface.js';

const STORES_CACHE_NAMESPACE = 'sales';
const STORES_CACHE_TTL_SECONDS = 600;

export class ListStoresUseCases implements UseCasesInterface {
  constructor(
    private readonly storeRepository: StoreRepositoryInterface,
    private readonly cacheService?: CacheServiceInterface,
  ) {}

  async execute(): Promise<StoreReference[]> {
    let cacheKey: string | null = null;
    if (this.cacheService) {
      const version = await this.cacheService.getNamespaceVersion(
        STORES_CACHE_NAMESPACE,
      );
      cacheKey = `stores:v${version}:active`;
      const cached = await this.cacheService.get<StoreReference[]>(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const stores = await this.storeRepository.findAllActive();

    if (this.cacheService && cacheKey) {
      await this.cacheService.set(cacheKey, stores, STORES_CACHE_TTL_SECONDS);
    }

    return stores;
  }
}
