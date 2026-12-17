import { writeFileSync } from 'node:fs';
import * as bcrypt from 'bcrypt';
import { Redis } from 'ioredis';
import { v4 as uuidv4 } from 'uuid';
import { UserRoleEnum } from '../../../domain/enums/module-permissions.enum.js';
import { RevenueCalculatorService } from '../../../domain/services/revenue-calculator.service.js';
import { OnlineEventEntity } from '../../entity/online-event/online-event.entity.js';
import { PosLineEntity } from '../../entity/pos-line/pos-line.entity.js';
import { StoreEntity } from '../../entity/store/store.entity.js';
import {
  loadAllNormalizedData,
  resolveDataDir,
} from '../../ingestion/file-data-loader.js';
import AppDataSource from '../type-orm/data-source.js';

const BATCH_SIZE = 1000;

async function seedDefaultUsers(): Promise<void> {
  const passwordHash = await bcrypt.hash('P@ssw0rd', 10);
  const defaultUsers = [
    {
      id: uuidv4(),
      name: 'Ratna Wijaya (Finance)',
      username: 'finance',
      email: 'finance@nusamart.co.id',
      role: UserRoleEnum.FINANCE,
      storeId: null,
    },
    {
      id: uuidv4(),
      name: 'Yohana Wanggai (Manokwari)',
      username: 'manager.s017',
      email: 'manager.s017@nusamart.co.id',
      role: UserRoleEnum.STORE_MANAGER,
      storeId: 'S017',
    },
    {
      id: uuidv4(),
      name: 'Budi Santoso (Flagship Jakarta)',
      username: 'manager.s001',
      email: 'manager.s001@nusamart.co.id',
      role: UserRoleEnum.STORE_MANAGER,
      storeId: 'S001',
    },
  ];

  for (const u of defaultUsers) {
    await AppDataSource.query(
      `
      INSERT INTO "TB_M_USER"
        ("ID", "NAME", "USERNAME", "PASSWORD", "EMAIL", "ROLE", "STORE_ID", "IS_ACTIVE")
      VALUES ($1, $2, $3, $4, $5, $6, $7, true)
      ON CONFLICT ("USERNAME") DO NOTHING
      `,
      [u.id, u.name, u.username, passwordHash, u.email, u.role, u.storeId],
    );
  }
}

async function main(): Promise<void> {
  const startedAt = Date.now();
  const dataDir = resolveDataDir();
  const calculator = new RevenueCalculatorService();

  console.log(`[Ingest] Reading data from ${dataDir}...`);
  const {
    stores,
    posLines,
    onlineEvents,
    posFilesCount,
    skippedUnlistedStorePos,
    skippedUnlistedStoreEvents,
  } = loadAllNormalizedData(dataDir, calculator);

  console.log(
    `[Ingest] Parsed ${stores.size} stores, ${posFilesCount} POS files (${posLines.length} rows, ${skippedUnlistedStorePos} unlisted skipped), ${onlineEvents.length} online events (${skippedUnlistedStoreEvents} unlisted skipped).`,
  );

  await AppDataSource.initialize();
  try {
    console.log('[Ingest] Running TypeORM migrations...');
    await AppDataSource.runMigrations();

    console.log('[Ingest] Upserting TB_M_STORE...');
    const storeRepo = AppDataSource.getRepository(StoreEntity);
    await storeRepo.upsert(Array.from(stores.values()), ['storeId']);

    console.log('[Ingest] Seeding default portal users (TB_M_USER)...');
    await seedDefaultUsers();

    console.log(
      '[Ingest] Bulk-inserting TB_T_POS_LINE (idempotent ON CONFLICT DO NOTHING)...',
    );
    for (let i = 0; i < posLines.length; i += BATCH_SIZE) {
      const chunk = posLines.slice(i, i + BATCH_SIZE).map((l) => ({
        storeId: l.storeId,
        txnId: l.txnId,
        lineNo: l.lineNo,
        posTerminal: l.posTerminal,
        posVersion: l.posVersion,
        txnTime: l.txnTime,
        businessDate: l.businessDate,
        txnType: l.txnType,
        sku: l.sku,
        qty: l.qty,
        unitPriceIdr: String(l.unitPriceIdr),
        discountAmountIdr: String(l.discountAmountIdr),
        rawAmountIdr: String(l.rawAmountIdr),
        netRevenueIdr: String(l.netRevenueIdr),
        paymentMethod: l.paymentMethod,
        memberId: l.memberId,
        sourceFolder: l.sourceFolder,
      }));
      await AppDataSource.createQueryBuilder()
        .insert()
        .into(PosLineEntity)
        .values(chunk)
        .orIgnore()
        .execute();
    }

    console.log(
      '[Ingest] Bulk-inserting TB_T_ONLINE_EVENT (idempotent ON CONFLICT DO NOTHING)...',
    );
    for (let i = 0; i < onlineEvents.length; i += BATCH_SIZE) {
      const chunk = onlineEvents.slice(i, i + BATCH_SIZE).map((e) => ({
        eventId: e.eventId,
        eventType: e.eventType,
        orderId: e.orderId,
        lineNo: e.lineNo,
        storeId: e.storeId,
        eventTimeUtc: e.eventTimeUtc,
        receivedAtUtc: e.receivedAtUtc,
        businessDate: e.businessDate,
        sku: e.sku,
        qty: e.qty,
        grossAmountIdr: String(e.grossAmountIdr),
        taxAmountIdr: String(e.taxAmountIdr),
        netRevenueIdr: String(e.netRevenueIdr),
        memberId: e.memberId,
      }));
      await AppDataSource.createQueryBuilder()
        .insert()
        .into(OnlineEventEntity)
        .values(chunk)
        .orIgnore()
        .execute();
    }

    console.log('[Ingest] Rebuilding TB_R_DAILY_SALES pre-aggregated table...');
    await AppDataSource.transaction(async (manager) => {
      await manager.query(`DELETE FROM "TB_R_DAILY_SALES"`);
      await manager.query(`
        WITH pos_agg AS (
          SELECT "STORE_ID", "BUSINESS_DATE", SUM("NET_REVENUE_IDR")::BIGINT AS pos_net
          FROM "TB_T_POS_LINE"
          GROUP BY "STORE_ID", "BUSINESS_DATE"
        ),
        online_agg AS (
          SELECT "STORE_ID", "BUSINESS_DATE", SUM("NET_REVENUE_IDR")::BIGINT AS online_net
          FROM "TB_T_ONLINE_EVENT"
          GROUP BY "STORE_ID", "BUSINESS_DATE"
        )
        INSERT INTO "TB_R_DAILY_SALES"
          ("STORE_ID", "BUSINESS_DATE", "POS_NET_REVENUE_IDR", "ONLINE_NET_REVENUE_IDR", "NET_REVENUE_IDR", "UPDATED_AT")
        SELECT
          COALESCE(p."STORE_ID", o."STORE_ID") AS store_id,
          COALESCE(p."BUSINESS_DATE", o."BUSINESS_DATE") AS business_date,
          COALESCE(p.pos_net, 0) AS pos_net,
          COALESCE(o.online_net, 0) AS online_net,
          COALESCE(p.pos_net, 0) + COALESCE(o.online_net, 0) AS total_net,
          now()
        FROM pos_agg p
        FULL OUTER JOIN online_agg o
          ON p."STORE_ID" = o."STORE_ID" AND p."BUSINESS_DATE" = o."BUSINESS_DATE"
      `);
    });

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

    if (process.env.REDIS_HOST) {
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
        console.warn('[Ingest] Redis cache bump skipped (fail-open):', (err as Error).message);
      } finally {
        await redis.quit().catch(() => undefined);
      }
    }

    console.log(
      `[Ingest] Done in ${((Date.now() - startedAt) / 1000).toFixed(2)}s.`,
    );
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((err) => {
  console.error('[Ingest] Fatal error:', err);
  process.exit(1);
});
