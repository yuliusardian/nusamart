import { describe, expect, it, vi } from 'vitest'
import type { SalesRepository } from '@/features/sales/domain/SalesRepository'
import { useDailySales } from '@/features/sales/presentation/composables/useDailySales'

function createRepoMock(): SalesRepository {
  return {
    getDailySales: vi.fn().mockResolvedValue({
      data: [
        {
          storeId: 'S017',
          storeName: 'NusaMart Manokwari',
          timezone: 'WIT',
          businessDate: '2026-09-14',
          posNetRevenueIdr: 6034200,
          onlineNetRevenueIdr: 2894000,
          netRevenueIdr: 8928200,
        },
      ],
      meta: {
        timestamp: '2026-10-05T00:00:00.000Z',
        summary: {
          totalNetRevenueIdr: 8928200,
          totalPosNetRevenueIdr: 6034200,
          totalOnlineNetRevenueIdr: 2894000,
          rowCount: 1,
          storeCount: 1,
        },
        pagination: {
          page: 1,
          pageSize: 30,
          totalItems: 1,
          totalPages: 1,
        },
      },
    }),
    getStores: vi.fn().mockResolvedValue([]),
    exportDailySalesCsv: vi.fn().mockResolvedValue(new Blob(['store_id,business_date,net_revenue_idr\n'])),
  }
}

describe('useDailySales composable', () => {
  it('never sends storeId query param or calls /stores when role is store_manager', async () => {
    const repo = createRepoMock()
    const composable = useDailySales({ canFilterByStore: false }, repo)
    composable.filters.storeId = 'S001' // even if tampered in state, must never be sent

    await composable.fetchStores()
    await composable.fetchSales()

    expect(repo.getStores).not.toHaveBeenCalled()
    expect(repo.getDailySales).toHaveBeenCalledWith(
      expect.objectContaining({ storeId: undefined }),
      expect.any(AbortSignal),
    )
    expect(composable.items.value).toHaveLength(1)
    expect(composable.pagination.value.totalItems).toBe(1)
  })

  it('sends selected storeId and fetches stores when role is finance', async () => {
    const repo = createRepoMock()
    const composable = useDailySales({ canFilterByStore: true }, repo)
    composable.filters.storeId = 'S017'

    await composable.fetchStores()
    await composable.fetchSales()

    expect(repo.getStores).toHaveBeenCalledTimes(1)
    expect(repo.getDailySales).toHaveBeenCalledWith(
      expect.objectContaining({ storeId: 'S017' }),
      expect.any(AbortSignal),
    )
  })
})
