import { StoreReference } from '../../services/revenue-calculator.service.interface.js';

export const STORE_REPOSITORY = Symbol('STORE_REPOSITORY');

export interface StoreRepositoryInterface {
  findAllActive(): Promise<StoreReference[]>;
  findByStoreId(storeId: string): Promise<StoreReference | null>;
  upsertMany(stores: StoreReference[]): Promise<void>;
}
