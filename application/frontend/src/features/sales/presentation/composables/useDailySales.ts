import { reactive, ref } from 'vue'
import { salesRepository } from '../../data/SalesApiRepository'
import type { CsvExportFormat, SalesRepository } from '../../domain/SalesRepository'
import type {
  DailySaleRecord,
  DailySalesSummary,
  PaginationMeta,
  StoreOption,
} from '../../domain/DailySale'

export function useDailySales(
  options: { canFilterByStore: boolean },
  repo: SalesRepository = salesRepository,
) {
  const filters = reactive({
    from: '2026-09-01',
    to: '2026-09-30',
    storeId: '',
    page: 1,
    pageSize: 30,
  })

  const items = ref<DailySaleRecord[]>([])
  const stores = ref<StoreOption[]>([])
  const summary = ref<DailySalesSummary>({
    totalNetRevenueIdr: 0,
    totalPosNetRevenueIdr: 0,
    totalOnlineNetRevenueIdr: 0,
    rowCount: 0,
    storeCount: 0,
  })
  const pagination = ref<PaginationMeta>({
    page: 1,
    pageSize: 30,
    totalItems: 0,
    totalPages: 1,
  })
  const loading = ref(false)
  const exporting = ref(false)
  const error = ref<string | null>(null)

  let activeController: AbortController | null = null

  function resolvedStoreParam(): string | undefined {
    // Store Managers never send storeId; the backend derives their store strictly from the PASETO token.
    if (!options.canFilterByStore) return undefined
    return filters.storeId || undefined
  }

  async function fetchStores(): Promise<void> {
    if (!options.canFilterByStore) return
    try {
      stores.value = await repo.getStores()
    } catch {
      // Non-fatal
    }
  }

  async function fetchSales(): Promise<void> {
    activeController?.abort()
    activeController = new AbortController()

    loading.value = true
    error.value = null
    try {
      const res = await repo.getDailySales(
        {
          from: filters.from,
          to: filters.to,
          storeId: resolvedStoreParam(),
          page: filters.page,
          pageSize: filters.pageSize,
        },
        activeController.signal,
      )
      items.value = res.data
      summary.value = res.meta.summary
      pagination.value = res.meta.pagination
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      error.value = err instanceof Error ? err.message : 'Failed to load daily sales'
    } finally {
      loading.value = false
    }
  }

  async function exportCsv(format: CsvExportFormat = 'standard'): Promise<void> {
    exporting.value = true
    error.value = null
    try {
      const blob = await repo.exportDailySalesCsv({
        from: filters.from,
        to: filters.to,
        storeId: resolvedStoreParam(),
        format: format === 'detailed' ? 'detailed' : undefined,
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = format === 'detailed' ? 'daily_sales_detailed.csv' : 'daily_sales.csv'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to export CSV'
    } finally {
      exporting.value = false
    }
  }

  function applyFilters(): Promise<void> {
    filters.page = 1
    return fetchSales()
  }

  function setPage(nextPage: number): Promise<void> {
    filters.page = nextPage
    return fetchSales()
  }

  return {
    filters,
    items,
    stores,
    summary,
    pagination,
    loading,
    exporting,
    error,
    fetchStores,
    fetchSales,
    applyFilters,
    setPage,
    exportCsv,
  }
}
