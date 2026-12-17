import { writeFileSync } from 'node:fs';
import { Redis } from 'ioredis';
import {
  StorageDriver,
  addTransactionalDataSource,
  initializeTransactionalContext,
} from 'typeorm-transactional';
import { v4 as uuidv4 } from 'uuid';
import { RevenueCalculatorService } from '../../../domain/services/revenue-calculator.service.js';
import {
  loadAllNormalizedData,
  resolveDataDir,
} from '../../ingestion/file-data-loader.js';
import { IngestionPersistenceService } from '../../ingestion/ingestion-persistence.service.js';
import AppDataSource from '../type-orm/data-source.js';

async function invalidateSalesCache(): Promise<void> {
  if (!process.env.REDIS_HOST) return;
  const redis = new Redis({
    host: process.env.REDIS_HOST,
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: 1,
    connectTimeout: 1000,
  });
  try {
    const nextVer = await redis.incr('ns_ver:sales');
    console.log(`[Ingest] Invalidated Redis sales cache (version -> ${nextVer}).`);
  } catch (err) {
    console.warn(
      '[Ingest] Redis cache bump skipped (fail-open):',
      (err as Error).message,
    );
  } finally {
    await redis.quit().catch(() => undefined);
  }
}

async function main(): Promise<void> {
  const startedAt = Date.now();
  const dataDir = resolveDataDir();
  const calculator = new RevenueCalculatorService();

  initializeTransactionalContext({
    storageDriver: StorageDriver.ASYNC_LOCAL_STORAGE,
  });
  addTransactionalDataSource(AppDataSource);

  console.log(`[Ingest] Reading data from ${dataDir}...`);
  const {
    stores,
    posLines: rawPosLines,
    onlineEvents: rawOnlineEvents,
    posFilesCount,
    skippedUnlistedStorePos,
    skippedUnlistedStoreEvents,
  } = loadAllNormalizedData(dataDir, calculator);

  const posLines = calculator.deduplicatePosLines(rawPosLines);
  const onlineEvents = calculator.deduplicateOnlineEvents(rawOnlineEvents);

  console.log(
    `[Ingest] Parsed ${stores.size} stores, ${posFilesCount} POS files (${rawPosLines.length} raw -> ${posLines.length} unique rows, ${skippedUnlistedStorePos} unlisted skipped), ${rawOnlineEvents.length} raw -> ${onlineEvents.length} unique online events (${skippedUnlistedStoreEvents} unlisted skipped).`,
  );

  await AppDataSource.initialize();
  const persistence = new IngestionPersistenceService(AppDataSource);
  const runId = uuidv4();

  try {
    console.log('[Ingest] Running TypeORM migrations...');
    await AppDataSource.runMigrations();

    await persistence.startRun({
      runId,
      posFilesCount,
      posRawRows: rawPosLines.length,
      posUniqueRows: posLines.length,
      onlineRawRows: rawOnlineEvents.length,
      onlineUniqueRows: onlineEvents.length,
    });

    console.log(
      '[Ingest] Executing atomic @Transactional() batch upsert (stores, users, POS, online, daily sales, change history)...',
    );
    const { impactedStoreDays, changedStoreDays } =
      await persistence.persistBatchAtomically({
        runId,
        stores: Array.from(stores.values()),
        posLines,
        onlineEvents,
      });

    // Transaction committed cleanly — safe to invalidate Redis cache now (awaited before CLI exits)
    await invalidateSalesCache();

    console.log(
      `[Ingest] Committed run ${runId} (${impactedStoreDays} impacted, ${changedStoreDays} changed store-days logged in TB_H_DAILY_SALES_CHANGE).`,
    );

    const septSummary = await AppDataSource.query(`
      SELECT
        COUNT(*)::INT AS row_count,
        SUM("NET_REVENUE_IDR")::BIGINT AS total_net
      FROM "TB_R_DAILY_SALES"
      WHERE "BUSINESS_DATE" BETWEEN '2026-09-01' AND '2026-09-30'
    `);
    const s017Check = await AppDataSource.query(`
      SELECT "NET_REVENUE_IDR"::BIGINT AS net
      FROM "TB_R_DAILY_SALES"
      WHERE "STORE_ID" = 'S017' AND "BUSINESS_DATE" = '2026-09-14'
    `);

    console.log(
      `[Ingest] Verified Sept 2026: ${septSummary[0].row_count} store-days, total net revenue = IDR ${Number(septSummary[0].total_net).toLocaleString('id-ID')}`,
    );
    console.log(
      `[Ingest] Verified S017 2026-09-14 = IDR ${Number(s017Check[0]?.net ?? 0).toLocaleString('id-ID')}`,
    );

    if (process.env.EXPORT_CSV_PATH) {
      const exportRows = (await AppDataSource.query(`
        SELECT
          "STORE_ID" AS "storeId",
          TO_CHAR("BUSINESS_DATE", 'YYYY-MM-DD') AS "businessDate",
          "NET_REVENUE_IDR"::BIGINT AS "netRevenueIdr"
        FROM "TB_R_DAILY_SALES"
        WHERE "BUSINESS_DATE" BETWEEN '2026-09-01' AND '2026-09-30'
        ORDER BY "STORE_ID" ASC, "BUSINESS_DATE" ASC
      `)) as Array<{
        storeId: string;
        businessDate: string;
        netRevenueIdr: string;
      }>;

      const csv = calculator.formatDailySalesCsv(
        exportRows.map((r) => ({
          storeId: r.storeId,
          businessDate: r.businessDate,
          netRevenueIdr: Number(r.netRevenueIdr),
        })),
      );
      writeFileSync(process.env.EXPORT_CSV_PATH, csv, 'utf-8');
      console.log(
        `[Ingest] Exported ${exportRows.length} rows to ${process.env.EXPORT_CSV_PATH}`,
      );
    }

    console.log(
      `[Ingest] Done in ${((Date.now() - startedAt) / 1000).toFixed(2)}s.`,
    );
  } catch (err) {
    await persistence
      .failRun(runId, err instanceof Error ? err.message : String(err))
      .catch(() => undefined);
    throw err;
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((err) => {
  console.error('[Ingest] Fatal error:', err);
  process.exit(1);
});
