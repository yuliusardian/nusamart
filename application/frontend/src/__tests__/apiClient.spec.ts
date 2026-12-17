import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  apiRequest,
  apiRequestPaginated,
  configureApiClient,
} from '@/core/http/apiClient'

describe('apiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    configureApiClient({ getToken: () => null })
  })

  it('unwraps ResponseObjectInterceptor { status, data, meta } envelope and injects Bearer token', async () => {
    configureApiClient({ getToken: () => 'v3.local.abc' })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: { code: 200, message: 'OK' },
          data: { username: 'finance', role: 'finance' },
          meta: { timestamp: '2026-10-05T00:00:00.000Z' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const result = await apiRequest<{ username: string; role: string }>('/auth/me')
    expect(result).toEqual({ username: 'finance', role: 'finance' })
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/auth\/me$/),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer v3.local.abc' }),
      }),
    )
  })

  it('preserves Shape B { data[], meta } on paginated endpoints', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: { code: 200, message: 'OK' },
          data: [{ storeId: 'S017', businessDate: '2026-09-14', netRevenueIdr: 8928200 }],
          meta: {
            timestamp: '2026-10-05T00:00:00.000Z',
            summary: { totalNetRevenueIdr: 8928200 },
            pagination: { page: 1, pageSize: 30, totalItems: 1, totalPages: 1 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const res = await apiRequestPaginated<
      { storeId: string; netRevenueIdr: number },
      { pagination: { totalItems: number } }
    >('/sales/daily', { query: { from: '2026-09-14', to: '2026-09-14' } })

    expect(res.data).toHaveLength(1)
    expect(res.meta.pagination.totalItems).toBe(1)
  })

  it('invokes onUnauthorized and throws ApiError on 401 responses', async () => {
    const onUnauthorized = vi.fn()
    configureApiClient({ getToken: () => 'expired', onUnauthorized })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid or expired PASETO token.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(apiRequest('/sales/daily')).rejects.toBeInstanceOf(ApiError)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })
})
