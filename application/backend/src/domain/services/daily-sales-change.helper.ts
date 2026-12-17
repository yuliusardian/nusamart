import type { DailySalesAggregate } from './revenue-calculator.service.interface.js';

export interface DailySalesChangeRecord {
  storeId: string;
  businessDate: string;
  changeType: 'INITIAL' | 'REVISED';
  prevPosNetIdr: number | null;
  newPosNetIdr: number;
  prevOnlineNetIdr: number | null;
  newOnlineNetIdr: number;
  prevNetRevenueIdr: number | null;
  newNetRevenueIdr: number;
  deltaNetRevenueIdr: number;
}

/**
 * Pure change-detection helper comparing prior TB_R_DAILY_SALES snapshots against
 * newly computed store-day totals. Emits only INITIAL or REVISED rows (unchanged
 * store-days produce zero audit noise).
 */
export function computeDailySalesChanges(
  previousByKey: ReadonlyMap<string, DailySalesAggregate>,
  nextRows: ReadonlyArray<DailySalesAggregate>,
): DailySalesChangeRecord[] {
  const changes: DailySalesChangeRecord[] = [];

  for (const next of nextRows) {
    const key = `${next.storeId}|${next.businessDate}`;
    const prev = previousByKey.get(key);

    if (!prev) {
      changes.push({
        storeId: next.storeId,
        businessDate: next.businessDate,
        changeType: 'INITIAL',
        prevPosNetIdr: null,
        newPosNetIdr: next.posNetRevenueIdr,
        prevOnlineNetIdr: null,
        newOnlineNetIdr: next.onlineNetRevenueIdr,
        prevNetRevenueIdr: null,
        newNetRevenueIdr: next.netRevenueIdr,
        deltaNetRevenueIdr: next.netRevenueIdr,
      });
      continue;
    }

    const changed =
      prev.posNetRevenueIdr !== next.posNetRevenueIdr ||
      prev.onlineNetRevenueIdr !== next.onlineNetRevenueIdr ||
      prev.netRevenueIdr !== next.netRevenueIdr;

    if (!changed) {
      continue;
    }

    changes.push({
      storeId: next.storeId,
      businessDate: next.businessDate,
      changeType: 'REVISED',
      prevPosNetIdr: prev.posNetRevenueIdr,
      newPosNetIdr: next.posNetRevenueIdr,
      prevOnlineNetIdr: prev.onlineNetRevenueIdr,
      newOnlineNetIdr: next.onlineNetRevenueIdr,
      prevNetRevenueIdr: prev.netRevenueIdr,
      newNetRevenueIdr: next.netRevenueIdr,
      deltaNetRevenueIdr: next.netRevenueIdr - prev.netRevenueIdr,
    });
  }

  return changes;
}
