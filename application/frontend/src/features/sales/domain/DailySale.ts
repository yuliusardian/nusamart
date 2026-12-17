export interface StoreOption {
  storeId: string
  storeName: string
  city: string
  timezone: 'WIB' | 'WITA' | 'WIT'
}

export interface DailySaleRecord {
  storeId: string
  storeName?: string
  timezone?: string
  businessDate: string
  posNetRevenueIdr: number
  onlineNetRevenueIdr: number
  netRevenueIdr: number
}

export interface DailySalesQuery {
  from: string
  to: string
  storeId?: string
  page?: number
  pageSize?: number
}

export interface DailySalesSummary {
  totalNetRevenueIdr: number
  totalPosNetRevenueIdr: number
  totalOnlineNetRevenueIdr: number
  rowCount: number
  storeCount: number
}

export interface PaginationMeta {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

export interface DailySalesResponse {
  data: DailySaleRecord[]
  meta: {
    timestamp: string
    summary: DailySalesSummary
    pagination: PaginationMeta
  }
}
