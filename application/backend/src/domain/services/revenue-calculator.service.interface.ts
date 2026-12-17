export type StoreTimezone = 'WIB' | 'WITA' | 'WIT';

export interface StoreReference {
  storeId: string;
  storeName: string;
  city: string;
  timezone: StoreTimezone;
  status: string;
  openedDate: string;
}

export type PosTxnType = 'SALE' | 'RETURN' | 'VOID';
export type OnlineEventType = 'order_paid' | 'order_refunded';

/**
 * Normalized, PII-stripped POS transaction line ready for persistence.
 * Notice `cashierNote` is intentionally omitted for UU PDP compliance.
 */
export interface NormalizedPosLine {
  storeId: string;
  txnId: string;
  lineNo: number;
  posTerminal: string;
  posVersion: string;
  txnTime: string;
  businessDate: string;
  txnType: PosTxnType;
  sku: string;
  qty: number;
  unitPriceIdr: number;
  discountAmountIdr: number;
  rawAmountIdr: number;
  netRevenueIdr: number;
  paymentMethod: string;
  memberId: string | null;
  sourceFolder: string;
  exportedAt: Date;
}

/**
 * Normalized, PII-stripped online order event ready for persistence.
 * Notice `customer` (email, phone) is intentionally omitted for UU PDP compliance.
 */
export interface NormalizedOnlineEvent {
  eventId: string;
  eventType: OnlineEventType;
  orderId: string;
  lineNo: number;
  storeId: string;
  eventTimeUtc: Date;
  receivedAtUtc: Date;
  businessDate: string;
  sku: string;
  qty: number;
  grossAmountIdr: number;
  taxAmountIdr: number;
  netRevenueIdr: number;
  memberId: string | null;
}

export interface DailySalesAggregate {
  storeId: string;
  businessDate: string;
  posNetRevenueIdr: number;
  onlineNetRevenueIdr: number;
  netRevenueIdr: number;
}

export interface RawOnlineEventInput {
  event_id: string;
  event_type: string;
  order_id: string;
  line_no: number | string;
  store_id: string;
  event_time: string;
  received_at: string;
  sku: string;
  qty: number | string;
  gross_amount: number | string;
  tax_amount: number | string;
  member_id?: string | null;
  customer?: unknown;
}

export const REVENUE_CALCULATOR_SERVICE = Symbol('REVENUE_CALCULATOR_SERVICE');

export interface RevenueCalculatorServiceInterface {
  /**
   * Parses a single POS CSV row (supporting KasirPro 4.1.3 v1 and 4.2.0 v2 schemas),
   * enforces the store master allow-list, strips 11% VAT for v4.2.0, applies RETURN/VOID
   * sign rules, and strips `cashier_note` PII. Returns null if the store is not in master.
   */
  normalizePosRow(
    header: readonly string[],
    row: readonly string[],
    sourceFolder: string,
    storeMap: ReadonlyMap<string, StoreReference>,
  ): NormalizedPosLine | null;

  /**
   * Parses a single online order event JSON record, enforces the store master allow-list,
   * converts UTC `event_time` into the store's local calendar date (WIB/WITA/WIT),
   * applies refund sign rules, and discards `customer` PII. Returns null if unlisted store.
   */
  normalizeOnlineEvent(
    raw: RawOnlineEventInput,
    storeMap: ReadonlyMap<string, StoreReference>,
  ): NormalizedOnlineEvent | null;

  /**
   * Converts an ISO UTC timestamp string into YYYY-MM-DD in the given Indonesian timezone.
   */
  toStoreLocalDate(utcIsoTimestamp: string, timezone: StoreTimezone): string;

  /**
   * Computes exact integer ex-VAT amount in IDR from a VAT-inclusive KasirPro 4.2.0 line amount.
   */
  stripVatFromGross(grossAmountIdr: number, vatRatePercent?: number): number;

  /**
   * Collapses duplicate POS lines on (storeId, txnId, lineNo) using latest-wins
   * semantics based on `exportedAt` (>= wins for revised files, older replays ignored).
   */
  deduplicatePosLines(lines: Iterable<NormalizedPosLine>): NormalizedPosLine[];

  /**
   * Collapses duplicate online events on (eventId) using latest-wins semantics
   * based on `receivedAtUtc` (>= wins for revised events, older replays ignored).
   */
  deduplicateOnlineEvents(
    events: Iterable<NormalizedOnlineEvent>,
  ): NormalizedOnlineEvent[];

  /**
   * Deduplicates normalized POS lines on (storeId, txnId, lineNo) and online events on (eventId),
   * then aggregates daily net revenue per (storeId, businessDate).
   */
  aggregateDailySales(
    posLines: Iterable<NormalizedPosLine>,
    onlineEvents: Iterable<NormalizedOnlineEvent>,
    dateFilter?: { from?: string; to?: string },
  ): DailySalesAggregate[];

  /**
   * Serializes daily sales rows into the exact graded 3-column CSV contract:
   * `store_id,business_date,net_revenue_idr`
   */
  formatDailySalesCsv(
    rows: ReadonlyArray<Pick<DailySalesAggregate, 'storeId' | 'businessDate' | 'netRevenueIdr'>>,
  ): string;

  /**
   * Serializes daily sales rows into an enriched 7-column Finance CSV:
   * `store_id,store_name,timezone,business_date,pos_net_revenue_idr,online_net_revenue_idr,net_revenue_idr`
   */
  formatDetailedDailySalesCsv(
    rows: ReadonlyArray<
      DailySalesAggregate & { storeName: string; timezone: StoreTimezone }
    >,
  ): string;
}
