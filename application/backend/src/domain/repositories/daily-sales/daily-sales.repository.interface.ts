import { StoreTimezone } from '../../services/revenue-calculator.service.interface.js';

export const DAILY_SALES_REPOSITORY = Symbol('DAILY_SALES_REPOSITORY');

export interface DailySalesFilter {
  from: string;
  to: string;
  storeId?: string;
  page: number;
  pageSize: number;
}

export interface DailySalesItem {
  storeId: string;
  storeName: string;
  timezone: StoreTimezone;
  businessDate: string;
  posNetRevenueIdr: number;
  onlineNetRevenueIdr: number;
  netRevenueIdr: number;
}

export interface DailySalesSummary {
  totalNetRevenueIdr: number;
  totalPosNetRevenueIdr: number;
  totalOnlineNetRevenueIdr: number;
  rowCount: number;
  storeCount: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

/**
 * Shape B paginated response:
 * `data` holds the page's resource array; `meta` holds query-level summary & pagination.
 */
export interface DailySalesPageResult {
  data: DailySalesItem[];
  meta: {
    timestamp: string;
    summary: DailySalesSummary;
    pagination: PaginationMeta;
  };
}

export interface DailySalesExportRow {
  storeId: string;
  storeName: string;
  timezone: StoreTimezone;
  businessDate: string;
  posNetRevenueIdr: number;
  onlineNetRevenueIdr: number;
  netRevenueIdr: number;
}

export interface DailySalesRepositoryInterface {
  findPaginated(filter: DailySalesFilter): Promise<DailySalesPageResult>;
  findForExport(filter: {
    from: string;
    to: string;
    storeId?: string;
  }): Promise<DailySalesExportRow[]>;
}
