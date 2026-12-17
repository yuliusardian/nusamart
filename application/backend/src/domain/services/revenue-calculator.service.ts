import {
  DailySalesAggregate,
  NormalizedOnlineEvent,
  NormalizedPosLine,
  OnlineEventType,
  PosTxnType,
  RawOnlineEventInput,
  RevenueCalculatorServiceInterface,
  StoreReference,
  StoreTimezone,
} from './revenue-calculator.service.interface.js';

const TZ_OFFSET_HOURS: Record<StoreTimezone, number> = {
  WIB: 7,
  WITA: 8,
  WIT: 9,
};

const DEFAULT_VAT_RATE_PERCENT = 11;

const REQUIRED_POS_COLUMNS = [
  'txn_id',
  'line_no',
  'store_id',
  'pos_terminal',
  'pos_version',
  'txn_time',
  'txn_type',
  'sku',
  'qty',
  'unit_price',
  'amount',
  'payment_method',
] as const;

/**
 * Pure domain implementation of NusaMart Finance's net revenue rules.
 * Zero framework or database dependencies — safe to unit test directly and reuse in both
 * the NestJS API and standalone batch ingestion jobs.
 */
export class RevenueCalculatorService implements RevenueCalculatorServiceInterface {
  constructor(private readonly vatRatePercent: number = DEFAULT_VAT_RATE_PERCENT) {}

  toStoreLocalDate(utcIsoTimestamp: string, timezone: StoreTimezone): string {
    const parsedMs = Date.parse(utcIsoTimestamp);
    if (Number.isNaN(parsedMs)) {
      throw new Error(`Invalid UTC timestamp: ${utcIsoTimestamp}`);
    }
    const offsetHours = TZ_OFFSET_HOURS[timezone];
    const localDate = new Date(parsedMs + offsetHours * 3_600_000);
    const yyyy = localDate.getUTCFullYear();
    const mm = String(localDate.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(localDate.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  stripVatFromGross(
    grossAmountIdr: number,
    vatRatePercent: number = this.vatRatePercent,
  ): number {
    // Exact integer rounding (half-away-from-zero) matching Finance's 11% PPN definition
    const divisor = 100 + vatRatePercent;
    return Math.round((grossAmountIdr * 100) / divisor);
  }

  normalizePosRow(
    header: readonly string[],
    row: readonly string[],
    sourceFolder: string,
    storeMap: ReadonlyMap<string, StoreReference>,
  ): NormalizedPosLine | null {
    if (row.length !== header.length) {
      throw new Error(
        `POS CSV column mismatch in ${sourceFolder}: expected ${header.length}, got ${row.length}`,
      );
    }

    const record: Record<string, string> = {};
    for (let i = 0; i < header.length; i++) {
      record[header[i].trim()] = (row[i] ?? '').trim();
    }

    for (const col of REQUIRED_POS_COLUMNS) {
      if (!(col in record)) {
        throw new Error(
          `POS CSV missing required column "${col}" in ${sourceFolder}`,
        );
      }
    }

    const storeId = record['store_id'];
    if (!storeId || !storeMap.has(storeId)) {
      // Finance Definition #5: Only stores listed in the store master are counted.
      return null;
    }

    const txnType = record['txn_type'] as PosTxnType;
    if (txnType !== 'SALE' && txnType !== 'RETURN' && txnType !== 'VOID') {
      throw new Error(`Unsupported POS txn_type "${txnType}" for store ${storeId}`);
    }

    const posVersion = record['pos_version'];
    const qty = Number.parseInt(record['qty'], 10);
    const unitPriceIdr = Number.parseInt(record['unit_price'], 10);
    const rawAmountIdr = Number.parseInt(record['amount'], 10);
    const discountAmountIdr =
      record['discount_amount'] !== undefined && record['discount_amount'] !== ''
        ? Number.parseInt(record['discount_amount'], 10)
        : 0;

    if (
      Number.isNaN(qty) ||
      Number.isNaN(unitPriceIdr) ||
      Number.isNaN(rawAmountIdr) ||
      Number.isNaN(discountAmountIdr)
    ) {
      throw new Error(`Invalid numeric value in POS row ${storeId}/${record['txn_id']}`);
    }

    // KasirPro 4.2.0 exports VAT-inclusive `amount` (11% PPN); 4.1.3 exports ex-VAT `amount`.
    const isVatInclusive = this.isVatInclusivePosVersion(posVersion);
    const exVatAbs = isVatInclusive
      ? this.stripVatFromGross(Math.abs(rawAmountIdr))
      : Math.abs(rawAmountIdr);

    let netRevenueIdr = 0;
    if (txnType === 'SALE') {
      netRevenueIdr = exVatAbs;
    } else if (txnType === 'RETURN') {
      // POS RETURN rows carry qty < 0 and amount > 0; returns MUST reduce revenue.
      netRevenueIdr = -exVatAbs;
    } else {
      // Finance Definition #3: VOID transactions are not counted.
      netRevenueIdr = 0;
    }

    const txnTime = record['txn_time'];
    const businessDate = txnTime.slice(0, 10); // POS txn_time is already store-local time
    if (!/^\d{4}-\d{2}-\d{2}$/.test(businessDate)) {
      throw new Error(`Invalid POS txn_time "${txnTime}" for store ${storeId}`);
    }

    const memberId = record['member_id'] ? record['member_id'] : null;
    const rawExportedAt = record['exported_at'];
    const parsedExportedMs = rawExportedAt
      ? Date.parse(rawExportedAt)
      : Date.parse(`${txnTime.replace(' ', 'T')}+07:00`);
    const exportedAt = Number.isNaN(parsedExportedMs)
      ? new Date(0)
      : new Date(parsedExportedMs);

    // UU PDP Compliance: `cashier_note` is deliberately discarded and never returned.
    return {
      storeId,
      txnId: record['txn_id'],
      lineNo: Number.parseInt(record['line_no'], 10),
      posTerminal: record['pos_terminal'],
      posVersion,
      txnTime,
      businessDate,
      txnType,
      sku: record['sku'],
      qty,
      unitPriceIdr,
      discountAmountIdr,
      rawAmountIdr,
      netRevenueIdr,
      paymentMethod: record['payment_method'],
      memberId,
      sourceFolder,
      exportedAt,
    };
  }

  normalizeOnlineEvent(
    raw: RawOnlineEventInput,
    storeMap: ReadonlyMap<string, StoreReference>,
  ): NormalizedOnlineEvent | null {
    const store = storeMap.get(raw.store_id);
    if (!store) {
      // Finance Definition #5: Only stores listed in the store master are counted.
      return null;
    }

    const eventType = raw.event_type as OnlineEventType;
    if (eventType !== 'order_paid' && eventType !== 'order_refunded') {
      throw new Error(`Unsupported online event_type "${raw.event_type}"`);
    }

    const grossAmountIdr = Number(raw.gross_amount);
    const taxAmountIdr = Number(raw.tax_amount);
    const qty = Number(raw.qty);
    const lineNo = Number(raw.line_no);

    if (
      !Number.isFinite(grossAmountIdr) ||
      !Number.isFinite(taxAmountIdr) ||
      !Number.isFinite(qty) ||
      !Number.isFinite(lineNo)
    ) {
      throw new Error(`Invalid numeric fields in online event ${raw.event_id}`);
    }

    const exVatAbs = Math.abs(grossAmountIdr - taxAmountIdr);
    const netRevenueIdr = eventType === 'order_refunded' ? -exVatAbs : exVatAbs;
    const businessDate = this.toStoreLocalDate(raw.event_time, store.timezone);

    // UU PDP Compliance: `raw.customer` (email, phone) is deliberately discarded.
    return {
      eventId: raw.event_id,
      eventType,
      orderId: raw.order_id,
      lineNo,
      storeId: raw.store_id,
      eventTimeUtc: new Date(raw.event_time),
      receivedAtUtc: new Date(raw.received_at),
      businessDate,
      sku: raw.sku,
      qty,
      grossAmountIdr,
      taxAmountIdr,
      netRevenueIdr,
      memberId: raw.member_id ? String(raw.member_id) : null,
    };
  }

  deduplicatePosLines(lines: Iterable<NormalizedPosLine>): NormalizedPosLine[] {
    const dedup = new Map<string, NormalizedPosLine>();
    for (const line of lines) {
      // Composite natural key: txn_id is only unique per store terminal, NOT globally!
      const key = `${line.storeId}|${line.txnId}|${line.lineNo}`;
      const existing = dedup.get(key);
      if (!existing || line.exportedAt.getTime() >= existing.exportedAt.getTime()) {
        dedup.set(key, line);
      }
    }
    return Array.from(dedup.values());
  }

  deduplicateOnlineEvents(
    events: Iterable<NormalizedOnlineEvent>,
  ): NormalizedOnlineEvent[] {
    const dedup = new Map<string, NormalizedOnlineEvent>();
    for (const ev of events) {
      const existing = dedup.get(ev.eventId);
      if (
        !existing ||
        ev.receivedAtUtc.getTime() >= existing.receivedAtUtc.getTime()
      ) {
        dedup.set(ev.eventId, ev);
      }
    }
    return Array.from(dedup.values());
  }

  aggregateDailySales(
    posLines: Iterable<NormalizedPosLine>,
    onlineEvents: Iterable<NormalizedOnlineEvent>,
    dateFilter?: { from?: string; to?: string },
  ): DailySalesAggregate[] {
    const dedupPos = this.deduplicatePosLines(posLines);
    const dedupEvents = this.deduplicateOnlineEvents(onlineEvents);

    const totals = new Map<string, DailySalesAggregate>();
    const withinRange = (date: string): boolean => {
      if (dateFilter?.from && date < dateFilter.from) return false;
      if (dateFilter?.to && date > dateFilter.to) return false;
      return true;
    };

    const getOrInit = (storeId: string, businessDate: string): DailySalesAggregate => {
      const k = `${storeId}|${businessDate}`;
      let entry = totals.get(k);
      if (!entry) {
        entry = {
          storeId,
          businessDate,
          posNetRevenueIdr: 0,
          onlineNetRevenueIdr: 0,
          netRevenueIdr: 0,
        };
        totals.set(k, entry);
      }
      return entry;
    };

    for (const line of dedupPos) {
      if (!withinRange(line.businessDate)) continue;
      const entry = getOrInit(line.storeId, line.businessDate);
      entry.posNetRevenueIdr += line.netRevenueIdr;
      entry.netRevenueIdr += line.netRevenueIdr;
    }

    for (const ev of dedupEvents) {
      if (!withinRange(ev.businessDate)) continue;
      const entry = getOrInit(ev.storeId, ev.businessDate);
      entry.onlineNetRevenueIdr += ev.netRevenueIdr;
      entry.netRevenueIdr += ev.netRevenueIdr;
    }

    return Array.from(totals.values()).sort((a, b) => {
      if (a.storeId !== b.storeId) return a.storeId.localeCompare(b.storeId);
      return a.businessDate.localeCompare(b.businessDate);
    });
  }

  formatDailySalesCsv(
    rows: ReadonlyArray<Pick<DailySalesAggregate, 'storeId' | 'businessDate' | 'netRevenueIdr'>>,
  ): string {
    const sorted = [...rows].sort((a, b) => {
      if (a.storeId !== b.storeId) return a.storeId.localeCompare(b.storeId);
      return a.businessDate.localeCompare(b.businessDate);
    });
    const lines = ['store_id,business_date,net_revenue_idr'];
    for (const row of sorted) {
      lines.push(`${row.storeId},${row.businessDate},${row.netRevenueIdr}`);
    }
    return `${lines.join('\n')}\n`;
  }

  formatDetailedDailySalesCsv(
    rows: ReadonlyArray<
      DailySalesAggregate & { storeName: string; timezone: StoreTimezone }
    >,
  ): string {
    const sorted = [...rows].sort((a, b) => {
      if (a.storeId !== b.storeId) return a.storeId.localeCompare(b.storeId);
      return a.businessDate.localeCompare(b.businessDate);
    });
    const escapeCsv = (val: string): string =>
      val.includes(',') || val.includes('"') || val.includes('\n')
        ? `"${val.replace(/"/g, '""')}"`
        : val;
    const lines = [
      'store_id,store_name,timezone,business_date,pos_net_revenue_idr,online_net_revenue_idr,net_revenue_idr',
    ];
    for (const row of sorted) {
      lines.push(
        `${row.storeId},${escapeCsv(row.storeName)},${row.timezone},${row.businessDate},${row.posNetRevenueIdr},${row.onlineNetRevenueIdr},${row.netRevenueIdr}`,
      );
    }
    return `${lines.join('\n')}\n`;
  }

  private isVatInclusivePosVersion(posVersion: string): boolean {
    const parts = posVersion.split('.').map((p) => Number.parseInt(p, 10));
    const major = parts[0] ?? 0;
    const minor = parts[1] ?? 0;
    return major > 4 || (major === 4 && minor >= 2);
  }
}
