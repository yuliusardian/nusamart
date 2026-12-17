import { describe, expect, it } from 'vitest';
import { computeDailySalesChanges } from '../../src/domain/services/daily-sales-change.helper.js';
import type { DailySalesAggregate } from '../../src/domain/services/revenue-calculator.service.interface.js';

describe('computeDailySalesChanges (TB_H_DAILY_SALES_CHANGE delta logic)', () => {
  it('marks new store-days as INITIAL with full net revenue as delta', () => {
    const prev = new Map<string, DailySalesAggregate>();
    const next: DailySalesAggregate[] = [
      {
        storeId: 'S017',
        businessDate: '2026-09-14',
        posNetRevenueIdr: 6_034_200,
        onlineNetRevenueIdr: 2_894_000,
        netRevenueIdr: 8_928_200,
      },
    ];

    const changes = computeDailySalesChanges(prev, next);
    expect(changes).toEqual([
      {
        storeId: 'S017',
        businessDate: '2026-09-14',
        changeType: 'INITIAL',
        prevPosNetIdr: null,
        newPosNetIdr: 6_034_200,
        prevOnlineNetIdr: null,
        newOnlineNetIdr: 2_894_000,
        prevNetRevenueIdr: null,
        newNetRevenueIdr: 8_928_200,
        deltaNetRevenueIdr: 8_928_200,
      },
    ]);
  });

  it('produces zero history rows when re-ingesting unchanged store-days (idempotent)', () => {
    const row: DailySalesAggregate = {
      storeId: 'S017',
      businessDate: '2026-09-14',
      posNetRevenueIdr: 6_034_200,
      onlineNetRevenueIdr: 2_894_000,
      netRevenueIdr: 8_928_200,
    };
    const prev = new Map<string, DailySalesAggregate>([['S017|2026-09-14', row]]);
    expect(computeDailySalesChanges(prev, [{ ...row }])).toEqual([]);
  });

  it('records REVISED row with exact signed delta when a file is amended or late data arrives', () => {
    const prev = new Map<string, DailySalesAggregate>([
      [
        'S001|2026-09-10',
        {
          storeId: 'S001',
          businessDate: '2026-09-10',
          posNetRevenueIdr: 50_000_000,
          onlineNetRevenueIdr: 20_000_000,
          netRevenueIdr: 70_000_000,
        },
      ],
    ]);

    const next: DailySalesAggregate[] = [
      {
        storeId: 'S001',
        businessDate: '2026-09-10',
        posNetRevenueIdr: 49_500_000, // e.g. VOID revision reduced POS by 500k
        onlineNetRevenueIdr: 20_000_000,
        netRevenueIdr: 69_500_000,
      },
    ];

    const changes = computeDailySalesChanges(prev, next);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toEqual({
      storeId: 'S001',
      businessDate: '2026-09-10',
      changeType: 'REVISED',
      prevPosNetIdr: 50_000_000,
      newPosNetIdr: 49_500_000,
      prevOnlineNetIdr: 20_000_000,
      newOnlineNetIdr: 20_000_000,
      prevNetRevenueIdr: 70_000_000,
      newNetRevenueIdr: 69_500_000,
      deltaNetRevenueIdr: -500_000,
    });
  });
});
