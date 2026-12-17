import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  StorageDriver,
  addTransactionalDataSource,
  deleteDataSourceByName,
  initializeTransactionalContext,
} from 'typeorm-transactional';
import { IngestionPersistenceService } from '../../src/infrastructure/ingestion/ingestion-persistence.service.js';

function createFakeDataSource(opts?: { failOnSqlContaining?: string }) {
  const calls: string[] = [];
  const txManager = {
    getRepository: () => ({
      upsert: vi.fn(async () => {
        calls.push('upsert:TB_M_STORE');
      }),
    }),
    query: vi.fn(async (sql: string) => {
      calls.push(sql.trim().split('\n')[0]);
      if (opts?.failOnSqlContaining && sql.includes(opts.failOnSqlContaining)) {
        throw new Error('Simulated DB connection drop mid-batch');
      }
      if (sql.includes('FROM "TB_R_DAILY_SALES"')) {
        return [];
      }
      if (sql.includes('INSERT INTO "TB_R_DAILY_SALES"')) {
        return [
          {
            storeId: 'S017',
            businessDate: '2026-09-14',
            posNetRevenueIdr: '6034200',
            onlineNetRevenueIdr: '2894000',
            netRevenueIdr: '8928200',
          },
        ];
      }
      return [];
    }),
    transaction: vi.fn(async (cb: (m: unknown) => Promise<unknown>) => {
      calls.push('BEGIN');
      try {
        const res = await cb(txManager);
        calls.push('COMMIT');
        return res;
      } catch (err) {
        calls.push('ROLLBACK');
        throw err;
      }
    }),
  };

  const dataSource = {
    name: 'default',
    manager: txManager,
    query: vi.fn(),
    createQueryBuilder: vi.fn(),
    transaction: txManager.transaction,
  } as any;

  return { dataSource, calls };
}

describe('IngestionPersistenceService (@Transactional safety)', () => {
  beforeEach(() => {
    initializeTransactionalContext({
      storageDriver: StorageDriver.ASYNC_LOCAL_STORAGE,
    });
  });

  afterEach(() => {
    deleteDataSourceByName('default');
  });

  it('commits all tables atomically and triggers post-commit hook on success', async () => {
    const { dataSource, calls } = createFakeDataSource();
    addTransactionalDataSource({ name: 'default', dataSource });

    const onCommit = vi.fn();
    const svc = new IngestionPersistenceService(dataSource);
    const result = await svc.persistBatchAtomically({
      runId: 'run-ok',
      stores: [
        {
          storeId: 'S017',
          storeName: 'NusaMart Manokwari',
          city: 'Manokwari',
          timezone: 'WIT',
          status: 'active',
          openedDate: '2023-11-01',
        },
      ],
      posLines: [
        {
          storeId: 'S017',
          txnId: 'T01-1',
          lineNo: 1,
          posTerminal: 'T01',
          posVersion: '4.1.3',
          txnTime: '2026-09-14 10:00:00',
          businessDate: '2026-09-14',
          txnType: 'SALE',
          sku: 'SKU-1001',
          qty: 1,
          unitPriceIdr: 6_034_200,
          discountAmountIdr: 0,
          rawAmountIdr: 6_034_200,
          netRevenueIdr: 6_034_200,
          paymentMethod: 'CASH',
          memberId: null,
          sourceFolder: '2026-09-14',
          exportedAt: new Date('2026-09-14T23:00:00+07:00'),
        },
      ],
      onlineEvents: [],
      onCommit,
    });

    // runOnTransactionCommit dispatches via setImmediate after commit resolves
    await new Promise((r) => setImmediate(r));

    expect(result).toEqual({ impactedStoreDays: 1, changedStoreDays: 1 });
    expect(calls[0]).toBe('BEGIN');
    expect(calls[calls.length - 1]).toBe('COMMIT');
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('rolls back entire transaction and skips post-commit hook when DB fails mid-batch', async () => {
    const { dataSource, calls } = createFakeDataSource({
      failOnSqlContaining: 'TB_T_POS_LINE',
    });
    addTransactionalDataSource({ name: 'default', dataSource });

    const onCommit = vi.fn();
    const svc = new IngestionPersistenceService(dataSource);

    await expect(
      svc.persistBatchAtomically({
        runId: 'run-fail',
        stores: [],
        posLines: [
          {
            storeId: 'S017',
            txnId: 'T01-1',
            lineNo: 1,
            posTerminal: 'T01',
            posVersion: '4.1.3',
            txnTime: '2026-09-14 10:00:00',
            businessDate: '2026-09-14',
            txnType: 'SALE',
            sku: 'SKU-1001',
            qty: 1,
            unitPriceIdr: 10000,
            discountAmountIdr: 0,
            rawAmountIdr: 10000,
            netRevenueIdr: 10000,
            paymentMethod: 'CASH',
            memberId: null,
            sourceFolder: '2026-09-14',
            exportedAt: new Date('2026-09-14T23:00:00+07:00'),
          },
        ],
        onlineEvents: [],
        onCommit,
      }),
    ).rejects.toThrow('Simulated DB connection drop mid-batch');

    expect(calls).toContain('BEGIN');
    expect(calls).toContain('ROLLBACK');
    expect(calls).not.toContain('COMMIT');
    expect(onCommit).not.toHaveBeenCalled();
  });
});
