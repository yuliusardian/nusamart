import type { DailySalesQuery, DailySalesResponse, StoreOption } from './DailySale'

export interface SalesRepository {
  getDailySales(query: DailySalesQuery, signal?: AbortSignal): Promise<DailySalesResponse>
  getStores(signal?: AbortSignal): Promise<StoreOption[]>
  exportDailySalesCsv(query: Pick<DailySalesQuery, 'from' | 'to' | 'storeId'>): Promise<Blob>
}
