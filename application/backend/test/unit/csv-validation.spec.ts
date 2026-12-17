import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RevenueCalculatorService } from '../../src/domain/services/revenue-calculator.service.js';
import type { StoreReference } from '../../src/domain/services/revenue-calculator.service.interface.js';
import {
  parseCsvContent,
  parseCsvLine,
} from '../../src/domain/utils/csv-parser.js';

const STORES = new Map<string, StoreReference>([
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
]);

describe('CSV Parsing & Inbound Validation', () => {
  const calc = new RevenueCalculatorService();

  it('handles quoted commas, escaped double quotes, and CRLF line endings', () => {
    const content =
      'a,b,c\r\n"hello, world","say ""hi""",plain\r\n1,2,3\r\n';
    const parsed = parseCsvContent(content);
    expect(parsed.header).toEqual(['a', 'b', 'c']);
    expect(parsed.rows).toEqual([
      ['hello, world', 'say "hi"', 'plain'],
      ['1', '2', '3'],
    ]);
    expect(parseCsvLine('"a,b",c')).toEqual(['a,b', 'c']);
  });

  it('rejects POS CSV rows with column count mismatch', () => {
    const header = [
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
    ];
    expect(() =>
      calc.normalizePosRow(header, ['T1', '1', 'S001'], '2026-09-01', STORES),
    ).toThrow(/column mismatch/i);
  });

  it('rejects POS CSV missing a mandatory column (schema drift guard)', () => {
    const headerMissingAmount = [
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
      'payment_method',
    ];
    const row = [
      'T1',
      '1',
      'S001',
      'T01',
      '4.1.3',
      '2026-09-01 09:00:00',
      'SALE',
      'SKU-1001',
      '1',
      '10000',
      'CASH',
    ];
    expect(() =>
      calc.normalizePosRow(headerMissingAmount, row, '2026-09-01', STORES),
    ).toThrow(/missing required column "amount"/i);
  });

  it('rejects unsupported txn_type, invalid numeric fields, and malformed txn_time', () => {
    const header = [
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
    ];

    expect(() =>
      calc.normalizePosRow(
        header,
        [
          'T1',
          '1',
          'S001',
          'T01',
          '4.1.3',
          '2026-09-01 09:00:00',
          'REFUND_UNKNOWN',
          'SKU-1001',
          '1',
          '10000',
          '10000',
          'CASH',
        ],
        '2026-09-01',
        STORES,
      ),
    ).toThrow(/Unsupported POS txn_type/);

    expect(() =>
      calc.normalizePosRow(
        header,
        [
          'T1',
          '1',
          'S001',
          'T01',
          '4.1.3',
          '2026-09-01 09:00:00',
          'SALE',
          'SKU-1001',
          '1',
          'NaN',
          '10000',
          'CASH',
        ],
        '2026-09-01',
        STORES,
      ),
    ).toThrow(/Invalid numeric value/);

    expect(() =>
      calc.normalizePosRow(
        header,
        [
          'T1',
          '1',
          'S001',
          'T01',
          '4.1.3',
          'bad-date',
          'SALE',
          'SKU-1001',
          '1',
          '10000',
          '10000',
          'CASH',
        ],
        '2026-09-01',
        STORES,
      ),
    ).toThrow(/Invalid POS txn_time/);
  });

  it('formats standard 3-column CSV and detailed 7-column CSV cleanly', () => {
    const sample = [
      {
        storeId: 'S017',
        storeName: 'NusaMart Manokwari, Papua',
        timezone: 'WIT' as const,
        businessDate: '2026-09-14',
        posNetRevenueIdr: 6034200,
        onlineNetRevenueIdr: 2894000,
        netRevenueIdr: 8928200,
      },
    ];

    const std = calc.formatDailySalesCsv(sample).trim().split('\n');
    expect(std).toEqual([
      'store_id,business_date,net_revenue_idr',
      'S017,2026-09-14,8928200',
    ]);

    const detailed = calc.formatDetailedDailySalesCsv(sample).trim().split('\n');
    expect(detailed).toEqual([
      'store_id,store_name,timezone,business_date,pos_net_revenue_idr,online_net_revenue_idr,net_revenue_idr',
      'S017,"NusaMart Manokwari, Papua",WIT,2026-09-14,6034200,2894000,8928200',
    ]);
  });
});

describe('Exported Root daily_sales.csv Contract Validation', () => {
  it('conforms strictly to BRIEF.md schema, row completeness, and ledger reconciliation', () => {
    const csvPath = resolve(process.cwd(), '../../daily_sales.csv');
    expect(existsSync(csvPath)).toBe(true);

    const { header, rows } = parseCsvContent(readFileSync(csvPath, 'utf-8'));
    expect(header).toEqual(['store_id', 'business_date', 'net_revenue_idr']);
    expect(rows).toHaveLength(1200); // 40 stores x 30 days in Sept 2026

    const seenKeys = new Set<string>();
    const stores = new Set<string>();
    let totalNet = 0;
    let s017Sep14: number | null = null;

    for (const row of rows) {
      expect(row).toHaveLength(3);
      const [storeId, businessDate, netStr] = row;

      expect(storeId).toMatch(/^S\d{3}$/);
      expect(businessDate).toMatch(/^2026-09-(0[1-9]|[12]\d|30)$/);
      expect(netStr).toMatch(/^-?\d+$/);

      const key = `${storeId}|${businessDate}`;
      expect(seenKeys.has(key)).toBe(false);
      seenKeys.add(key);
      stores.add(storeId);

      const net = Number.parseInt(netStr, 10);
      totalNet += net;
      if (storeId === 'S017' && businessDate === '2026-09-14') {
        s017Sep14 = net;
      }
    }

    expect(stores.size).toBe(40);
    expect(s017Sep14).toBe(8_928_200);
    expect(totalNet).toBe(16_705_323_500);
    expect(Math.round(totalNet / 10_000_000) * 10_000_000).toBe(16_710_000_000);
  });
});
