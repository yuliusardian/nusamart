import type { DailySalesQuery, DailySalesResponse, StoreOption } from './DailySale'

export type CsvExportFormat = 'standard' | 'detailed'

export interface SalesRepository {
  getDailySales(query: DailySalesQuery, signal?: AbortSignal): Promise<DailySalesResponse>
  getStores(signal?: AbortSignal): Promise<StoreOption[]>
  exportDailySalesCsv(
    query: Pick<DailySalesQuery, 'from' | 'to' | 'storeId'> & { format?: CsvExportFormat },
  ): Promise<Blob>
}
