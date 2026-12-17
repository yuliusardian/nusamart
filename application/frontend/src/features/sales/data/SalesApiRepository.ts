import { apiDownloadBlob, apiRequest, apiRequestPaginated } from '@/core/http/apiClient'
import type {
  DailySaleRecord,
  DailySalesQuery,
  DailySalesResponse,
  StoreOption,
} from '../domain/DailySale'
import type { SalesRepository } from '../domain/SalesRepository'

export class SalesApiRepository implements SalesRepository {
  async getDailySales(query: DailySalesQuery, signal?: AbortSignal): Promise<DailySalesResponse> {
    return apiRequestPaginated<DailySaleRecord, DailySalesResponse['meta']>('/sales/daily', {
      query: {
        from: query.from,
        to: query.to,
        storeId: query.storeId,
        page: query.page,
        pageSize: query.pageSize,
      },
      signal,
    })
  }

  async getStores(signal?: AbortSignal): Promise<StoreOption[]> {
    return apiRequest<StoreOption[]>('/stores', { signal })
  }

  async exportDailySalesCsv(
    query: Pick<DailySalesQuery, 'from' | 'to' | 'storeId'>,
  ): Promise<Blob> {
    return apiDownloadBlob('/sales/daily/export', {
      from: query.from,
      to: query.to,
      storeId: query.storeId,
    })
  }
}

export const salesRepository: SalesRepository = new SalesApiRepository()
