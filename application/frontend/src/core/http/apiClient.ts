export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

let tokenProvider: () => string | null = () => null
let unauthorizedHandler: (() => void) | null = null

export function configureApiClient(opts: {
  getToken: () => string | null
  onUnauthorized?: () => void
}): void {
  tokenProvider = opts.getToken
  unauthorizedHandler = opts.onUnauthorized ?? null
}

function buildUrl(path: string, query?: Record<string, string | number | undefined>): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  console.log(normalized);
  console.log(API_BASE);
  const url = `${API_BASE}${normalized}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== '') {
      params.set(k, String(v))
    }
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...extra }
  const token = tokenProvider()
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  return headers
}

async function extractErrorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string | string[] }
    if (Array.isArray(body.message)) return body.message.join(', ')
    if (typeof body.message === 'string') return body.message
  } catch {
    // ignore JSON parse failure
  }
  return res.statusText || `Request failed (${res.status})`
}

export async function apiRequest<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
    body?: unknown
    query?: Record<string, string | number | undefined>
    signal?: AbortSignal
  },
): Promise<T> {
  const method = options?.method ?? 'GET'
  const headers = authHeaders(
    options?.body !== undefined ? { 'Content-Type': 'application/json' } : { Accept: 'application/json' },
  )

  const res = await fetch(buildUrl(path, options?.query), {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options?.signal,
  })

  if (res.status === 401) {
    unauthorizedHandler?.()
  }

  if (!res.ok) {
    throw new ApiError(res.status, await extractErrorMessage(res))
  }

  const payload = (await res.json()) as { status?: unknown; data?: T } & T
  if (payload && typeof payload === 'object' && 'data' in payload && 'status' in payload) {
    return payload.data as T
  }
  return payload
}

export async function apiRequestPaginated<T, M>(
  path: string,
  options?: {
    query?: Record<string, string | number | undefined>
    signal?: AbortSignal
  },
): Promise<{ data: T[]; meta: M }> {
  const res = await fetch(buildUrl(path, options?.query), {
    method: 'GET',
    headers: authHeaders({ Accept: 'application/json' }),
    signal: options?.signal,
  })

  if (res.status === 401) {
    unauthorizedHandler?.()
  }

  if (!res.ok) {
    throw new ApiError(res.status, await extractErrorMessage(res))
  }

  const payload = (await res.json()) as { data: T[]; meta: M }
  return {
    data: payload.data,
    meta: payload.meta,
  }
}

export async function apiDownloadBlob(
  path: string,
  query?: Record<string, string | number | undefined>,
): Promise<Blob> {
  const res = await fetch(buildUrl(path, query), {
    method: 'GET',
    headers: authHeaders({ Accept: 'text/csv' }),
  })

  if (res.status === 401) {
    unauthorizedHandler?.()
  }

  if (!res.ok) {
    throw new ApiError(res.status, await extractErrorMessage(res))
  }

  return res.blob()
}
