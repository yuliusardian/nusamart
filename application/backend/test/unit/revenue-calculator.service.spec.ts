import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RevenueCalculatorService } from '../../src/domain/services/revenue-calculator.service.js';
import type { StoreReference } from '../../src/domain/services/revenue-calculator.service.interface.js';
import { parseCsvLine } from '../../src/domain/utils/csv-parser.js';
import { loadAllNormalizedData } from '../../src/infrastructure/ingestion/file-data-loader.js';

const V1_HEADER = [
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
  'member_id',
  'cashier_note',
  'exported_at',
];

const V2_HEADER = [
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
  'discount_amount',
  'amount',
  'payment_method',
  'member_id',
  'cashier_note',
  'exported_at',
];

const SAMPLE_STORES = new Map<string, StoreReference>([
  [
    'S001',
    {
      storeId: 'S001',
      storeName: 'NusaMart Flagship Jakarta',
      city: 'Jakarta',
      timezone: 'WIB',
      status: 'active',
      openedDate: '2014-03-01',
    },
  ],
  [
    'S017',
    {
      storeId: 'S017',
      storeName: 'NusaMart Manokwari',
      city: 'Manokwari',
      timezone: 'WIT',
      status: 'active',
      openedDate: '2023-11-01',
    },
  ],
  [
    'S026',
    {
      storeId: 'S026',
      storeName: 'NusaMart Bandar Lampung',
      city: 'Bandar Lampung',
      timezone: 'WIB',
      status: 'active',
      openedDate: '2018-07-01',
    },
  ],
]);

describe('RevenueCalculatorService', () => {
  const calc = new RevenueCalculatorService();

  it('parses KasirPro 4.1.3 (v1) SALE without stripping VAT', () => {
    const row = [
      'T01-100001',
      '1',
      'S001',
      'T01',
      '4.1.3',
      '2026-09-01 09:00:00',
      'SALE',
      'SKU-1001',
      '1',
      '125000',
      '118800',
      'QRIS',
      '',
      'promo kasir',
      '2026-09-01T23:00:00+07:00',
    ];
    const res = calc.normalizePosRow(V1_HEADER, row, '2026-09-01', SAMPLE_STORES);
    expect(res).not.toBeNull();
    expect(res!.netRevenueIdr).toBe(118800);
    expect(res!.businessDate).toBe('2026-09-01');
  });

  it('handles KasirPro 4.2.0 (v2) column shift and strips 11% VAT accurately', () => {
    const row = [
      'T02-200001',
      '1',
      'S026',
      'T02',
      '4.2.0',
      '2026-09-14 08:04:44',
      'SALE',
      'SKU-1047',
      '1',
      '27500',
      '0',
      '30525',
      'CASH',
      '',
      '',
      '2026-09-14T22:54:25+07:00',
    ];
    const res = calc.normalizePosRow(V2_HEADER, row, '2026-09-14', SAMPLE_STORES);
    expect(res!.discountAmountIdr).toBe(0);
    expect(res!.rawAmountIdr).toBe(30525);
    expect(res!.netRevenueIdr).toBe(27500);
  });

  it('negates POS RETURN (even when amount is positive) and zeroes VOID', () => {
    const retV1 = calc.normalizePosRow(
      V1_HEADER,
      [
        'T01-100002',
        '1',
        'S001',
        'T01',
        '4.1.3',
        '2026-09-02 12:00:00',
        'RETURN',
        'SKU-1040',
        '-1',
        '42000',
        '42000',
        'CASH',
        '',
        '',
        '2026-09-02T23:00:00+07:00',
      ],
      '2026-09-02',
      SAMPLE_STORES,
    );
    const retV2 = calc.normalizePosRow(
      V2_HEADER,
      [
        'T02-200002',
        '1',
        'S026',
        'T02',
        '4.2.0',
        '2026-09-14 15:58:32',
        'RETURN',
        'SKU-1092',
        '-2',
        '125000',
        '0',
        '277500',
        'DEBIT',
        '',
        '',
        '2026-09-14T22:54:25+07:00',
      ],
      '2026-09-14',
      SAMPLE_STORES,
    );
    const voidRow = calc.normalizePosRow(
      V2_HEADER,
      [
        'T02-200003',
        '1',
        'S026',
        'T02',
        '4.2.0',
        '2026-09-14 10:38:09',
        'VOID',
        'SKU-1063',
        '2',
        '55000',
        '0',
        '122100',
        'QRIS',
        '',
        '',
        '2026-09-14T22:54:25+07:00',
      ],
      '2026-09-14',
      SAMPLE_STORES,
    );

    expect(retV1!.netRevenueIdr).toBe(-42000);
    expect(retV2!.netRevenueIdr).toBe(-250000);
    expect(voidRow!.netRevenueIdr).toBe(0);
  });

  it('converts online event UTC timestamps to store local date (WIB/WITA/WIT) and subtracts refunds', () => {
    const paid = calc.normalizeOnlineEvent(
      {
        event_id: 'evt-1',
        event_type: 'order_paid',
        order_id: 'ORD-1',
        line_no: 1,
        store_id: 'S017',
        event_time: '2026-09-13T16:30:00Z',
        received_at: '2026-09-13T16:31:00Z',
        sku: 'SKU-9999',
        qty: 1,
        gross_amount: 61050,
        tax_amount: 6050,
        member_id: 'M1001',
        customer: { email: 'secret@example.com', phone: '081234567890' },
      },
      SAMPLE_STORES,
    );

    const refunded = calc.normalizeOnlineEvent(
      {
        event_id: 'evt-2',
        event_type: 'order_refunded',
        order_id: 'ORD-1',
        line_no: 1,
        store_id: 'S017',
        event_time: '2026-09-14T15:30:00Z',
        received_at: '2026-09-16T01:00:00Z',
        sku: 'SKU-9999',
        qty: 1,
        gross_amount: 61050,
        tax_amount: 6050,
        member_id: 'M1001',
        customer: { email: 'secret@example.com', phone: '081234567890' },
      },
      SAMPLE_STORES,
    );

    expect(paid!.businessDate).toBe('2026-09-14');
    expect(paid!.netRevenueIdr).toBe(55000);
    expect(refunded!.businessDate).toBe('2026-09-15');
    expect(refunded!.netRevenueIdr).toBe(-55000);
    expect('customer' in paid!).toBe(false);
    expect(JSON.stringify(paid)).not.toContain('secret@example.com');
    expect(JSON.stringify(paid)).not.toContain('081234567890');
  });

  it('strips cashier_note PII, handles quoted commas, and excludes unlisted stores', () => {
    const rawCsvLine =
      'T01-100009,1,S001,T01,4.1.3,2026-09-05 11:00:00,SALE,SKU-1126,1,50000,50000,CASH,,"klaim garansi, NIK 6508784432547842 a.n. Nanda",2026-09-05T23:00:00+07:00';
    const fields = parseCsvLine(rawCsvLine);
    expect(fields).toHaveLength(15);

    const normalized = calc.normalizePosRow(
      V1_HEADER,
      fields,
      '2026-09-05',
      SAMPLE_STORES,
    );
    expect(normalized).not.toBeNull();
    expect('cashierNote' in normalized!).toBe(false);
    expect('cashier_note' in normalized!).toBe(false);
    expect(JSON.stringify(normalized)).not.toContain('6508784432547842');

    const unlistedPos = calc.normalizePosRow(
      V1_HEADER,
      [
        'T01-999',
        '1',
        'S999',
        'T01',
        '4.1.3',
        '2026-09-05 11:00:00',
        'SALE',
        'SKU-1001',
        '1',
        '10000',
        '10000',
        'CASH',
        '',
        '',
        '2026-09-05T23:00:00+07:00',
      ],
      '2026-09-05',
      SAMPLE_STORES,
    );
    expect(unlistedPos).toBeNull();
  });

  it('deduplicates on composite (storeId, txnId, lineNo) without colliding across stores', () => {
    const s001 = calc.normalizePosRow(
      V1_HEADER,
      [
        'T03-100260',
        '1',
        'S001',
        'T03',
        '4.1.3',
        '2026-09-01 08:03:33',
        'SALE',
        'SKU-1083',
        '1',
        '12000',
        '12000',
        'QRIS',
        '',
        '',
        '2026-09-01T23:45:25+07:00',
      ],
      '2026-09-01',
      SAMPLE_STORES,
    )!;
    const s017 = calc.normalizePosRow(
      V1_HEADER,
      [
        'T03-100260',
        '1',
        'S017',
        'T03',
        '4.1.3',
        '2026-09-01 11:00:00',
        'SALE',
        'SKU-1064',
        '1',
        '250000',
        '250000',
        'DEBIT',
        '',
        '',
        '2026-09-01T23:01:15+07:00',
      ],
      '2026-09-01',
      SAMPLE_STORES,
    )!;
    const s001Dup = { ...s001, sourceFolder: '2026-09-02' };

    const agg = calc.aggregateDailySales([s001, s017, s001Dup], []);
    expect(agg).toHaveLength(2);
    expect(agg.find((a) => a.storeId === 'S001')!.netRevenueIdr).toBe(12000);
    expect(agg.find((a) => a.storeId === 'S017')!.netRevenueIdr).toBe(250000);
  });

  it('applies revised POS rows with newer exported_at and ignores older stale replays', () => {
    const original = calc.normalizePosRow(
      V1_HEADER,
      [
        'T01-900001',
        '1',
        'S001',
        'T01',
        '4.1.3',
        '2026-09-10 10:00:00',
        'SALE',
        'SKU-1001',
        '1',
        '55000',
        '55000',
        'CASH',
        '',
        '',
        '2026-09-10T22:00:00+07:00',
      ],
      '2026-09-10',
      SAMPLE_STORES,
    )!;

    // Revised export uploaded next day correcting amount to 50,000
    const revised = calc.normalizePosRow(
      V1_HEADER,
      [
        'T01-900001',
        '1',
        'S001',
        'T01',
        '4.1.3',
        '2026-09-10 10:00:00',
        'SALE',
        'SKU-1001',
        '1',
        '55000',
        '50000',
        'CASH',
        '',
        '',
        '2026-09-11T08:00:00+07:00',
      ],
      '2026-09-11',
      SAMPLE_STORES,
    )!;

    // Older partial file replayed later must NOT overwrite the newer revision
    const olderReplay = {
      ...original,
      netRevenueIdr: 55000,
      exportedAt: new Date('2026-09-10T21:00:00+07:00'),
    };

    const agg = calc.aggregateDailySales([original, revised, olderReplay], []);
    expect(agg).toHaveLength(1);
    expect(agg[0].netRevenueIdr).toBe(50000);

    // Revision changing SALE -> VOID with newer exported_at zeroes revenue
    const voidedRevision = calc.normalizePosRow(
      V1_HEADER,
      [
        'T01-900001',
        '1',
        'S001',
        'T01',
        '4.1.3',
        '2026-09-10 10:00:00',
        'VOID',
        'SKU-1001',
        '1',
        '55000',
        '55000',
        'CASH',
        '',
        '',
        '2026-09-12T08:00:00+07:00',
      ],
      '2026-09-12',
      SAMPLE_STORES,
    )!;
    const aggVoided = calc.aggregateDailySales([revised, voidedRevision], []);
    expect(aggVoided[0].netRevenueIdr).toBe(0);
  });

  it('reconciles full September 2026 dataset exactly against ledger and S017 ticket', () => {
    const dataDir = resolve(process.cwd(), '../../candidate/data');
    if (!existsSync(dataDir)) {
      // Raw 42 MB dataset is gitignored in CI; committed daily_sales.csv is validated separately in csv-validation.spec.ts
      return;
    }
    const { posLines, onlineEvents } = loadAllNormalizedData(dataDir, calc);

    const daily = calc.aggregateDailySales(posLines, onlineEvents, {
      from: '2026-09-01',
      to: '2026-09-30',
    });

    expect(daily).toHaveLength(1200);
    const totalSept = daily.reduce((sum, r) => sum + r.netRevenueIdr, 0);
    expect(totalSept).toBe(16_705_323_500);
    expect(Math.round(totalSept / 10_000_000) * 10_000_000).toBe(16_710_000_000);

    const s017Sep14 = daily.find(
      (r) => r.storeId === 'S017' && r.businessDate === '2026-09-14',
    );
    expect(s017Sep14?.netRevenueIdr).toBe(8_928_200);

    const dailyTwice = calc.aggregateDailySales(
      [...posLines, ...posLines.slice(0, 500)],
      [...onlineEvents, ...onlineEvents.slice(0, 200)],
      { from: '2026-09-01', to: '2026-09-30' },
    );
    expect(dailyTwice).toEqual(daily);
  }, 30_000);
});
