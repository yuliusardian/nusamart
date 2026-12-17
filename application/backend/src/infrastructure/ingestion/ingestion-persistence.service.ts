import * as bcrypt from 'bcrypt';
import type { DataSource } from 'typeorm';
import {
  Propagation,
  Transactional,
  runOnTransactionCommit,
} from 'typeorm-transactional';
import { v4 as uuidv4 } from 'uuid';
import { UserRoleEnum } from '../../domain/enums/module-permissions.enum.js';
import { computeDailySalesChanges } from '../../domain/services/daily-sales-change.helper.js';
import type {
  DailySalesAggregate,
  NormalizedOnlineEvent,
  NormalizedPosLine,
  StoreReference,
} from '../../domain/services/revenue-calculator.service.interface.js';
import { StoreEntity } from '../entity/store/store.entity.js';

const BATCH_SIZE = 1000;

export interface IngestionBatchPayload {
  runId: string;
  stores: StoreReference[];
  posLines: NormalizedPosLine[];
  onlineEvents: NormalizedOnlineEvent[];
  onCommit?: () => Promise<void> | void;
}

export interface IngestionRunMetadata {
  runId: string;
  posFilesCount: number;
  posRawRows: number;
  posUniqueRows: number;
  onlineRawRows: number;
  onlineUniqueRows: number;
}

/**
 * Transactional persistence adapter for batch ingestion using `typeorm-transactional`.
 *
 * - `startRun` / `failRun` use `Propagation.REQUIRES_NEW` so audit run status survives
 *   even when the main data transaction rolls back on a DB failure.
 * - `persistBatchAtomically` wraps ALL master, transaction, pre-aggregated, and delta-history
 *   writes inside a single `@Transactional()` boundary. If PostgreSQL drops or any chunk fails,
 *   zero partial state is committed and `onCommit` (e.g. Redis cache invalidation) never fires.
 */
export class IngestionPersistenceService {
  constructor(private readonly dataSource: DataSource) {}

  @Transactional({ propagation: Propagation.REQUIRES_NEW })
  async startRun(meta: IngestionRunMetadata): Promise<void> {
    await this.dataSource.manager.query(
      `
      INSERT INTO "TB_H_INGESTION_RUN" (
        "RUN_ID", "STARTED_AT", "STATUS",
        "POS_FILES_COUNT", "POS_RAW_ROWS", "POS_UNIQUE_ROWS",
        "ONLINE_RAW_ROWS", "ONLINE_UNIQUE_ROWS"
      )
      VALUES ($1, now(), 'RUNNING', $2, $3, $4, $5, $6)
      `,
      [
        meta.runId,
        meta.posFilesCount,
        meta.posRawRows,
        meta.posUniqueRows,
        meta.onlineRawRows,
        meta.onlineUniqueRows,
      ],
    );
  }

  @Transactional({ propagation: Propagation.REQUIRES_NEW })
  async failRun(runId: string, errorMessage: string): Promise<void> {
    await this.dataSource.manager.query(
      `
      UPDATE "TB_H_INGESTION_RUN"
      SET "FINISHED_AT" = now(),
          "STATUS" = 'FAILED',
          "ERROR_MESSAGE" = $2
      WHERE "RUN_ID" = $1
      `,
      [runId, errorMessage],
    );
  }

  @Transactional()
  async persistBatchAtomically(
    payload: IngestionBatchPayload,
  ): Promise<{ impactedStoreDays: number; changedStoreDays: number }> {
    const manager = this.dataSource.manager;

    // 1. Upsert TB_M_STORE
    await manager.getRepository(StoreEntity).upsert(payload.stores, ['storeId']);

    // 2. Seed default portal accounts (idempotent)
    await this.seedDefaultUsers();

    // 3. Timestamp-guarded upsert TB_T_POS_LINE
    for (let i = 0; i < payload.posLines.length; i += BATCH_SIZE) {
      await this.upsertPosLinesBatch(payload.posLines.slice(i, i + BATCH_SIZE));
    }

    // 4. Timestamp-guarded upsert TB_T_ONLINE_EVENT
    for (let i = 0; i < payload.onlineEvents.length; i += BATCH_SIZE) {
      await this.upsertOnlineEventsBatch(
        payload.onlineEvents.slice(i, i + BATCH_SIZE),
      );
    }

    // 5. Targeted upsert of impacted store-days in TB_R_DAILY_SALES + TB_H_DAILY_SALES_CHANGE
    const impactedPairs = new Map<
      string,
      { storeId: string; businessDate: string }
    >();
    for (const l of payload.posLines) {
      impactedPairs.set(`${l.storeId}|${l.businessDate}`, {
        storeId: l.storeId,
        businessDate: l.businessDate,
      });
    }
    for (const e of payload.onlineEvents) {
      impactedPairs.set(`${e.storeId}|${e.businessDate}`, {
        storeId: e.storeId,
        businessDate: e.businessDate,
      });
    }

    const impactedStoreIds = Array.from(impactedPairs.values()).map(
      (p) => p.storeId,
    );
    const impactedDates = Array.from(impactedPairs.values()).map(
      (p) => p.businessDate,
    );

    let changedCount = 0;
    if (impactedPairs.size > 0) {
      const priorRows = (await manager.query(
        `
        WITH impacted AS (
          SELECT store_id, business_date
          FROM unnest($1::varchar[], $2::date[]) AS t(store_id, business_date)
        )
        SELECT
          d."STORE_ID" AS "storeId",
          TO_CHAR(d."BUSINESS_DATE", 'YYYY-MM-DD') AS "businessDate",
          d."POS_NET_REVENUE_IDR"::BIGINT AS "posNetRevenueIdr",
          d."ONLINE_NET_REVENUE_IDR"::BIGINT AS "onlineNetRevenueIdr",
          d."NET_REVENUE_IDR"::BIGINT AS "netRevenueIdr"
        FROM "TB_R_DAILY_SALES" d
        INNER JOIN impacted i
          ON d."STORE_ID" = i.store_id AND d."BUSINESS_DATE" = i.business_date
        `,
        [impactedStoreIds, impactedDates],
      )) as Array<{
        storeId: string;
        businessDate: string;
        posNetRevenueIdr: string;
        onlineNetRevenueIdr: string;
        netRevenueIdr: string;
      }>;

      const priorMap = new Map<string, DailySalesAggregate>();
      for (const r of priorRows) {
        priorMap.set(`${r.storeId}|${r.businessDate}`, {
          storeId: r.storeId,
          businessDate: r.businessDate,
          posNetRevenueIdr: Number(r.posNetRevenueIdr),
          onlineNetRevenueIdr: Number(r.onlineNetRevenueIdr),
          netRevenueIdr: Number(r.netRevenueIdr),
        });
      }

      const upsertedRows = (await manager.query(
        `
        WITH impacted AS (
          SELECT store_id, business_date
          FROM unnest($1::varchar[], $2::date[]) AS t(store_id, business_date)
        ),
        pos_agg AS (
          SELECT p."STORE_ID" AS store_id, p."BUSINESS_DATE" AS business_date, SUM(p."NET_REVENUE_IDR")::BIGINT AS pos_net
          FROM "TB_T_POS_LINE" p
          INNER JOIN impacted i
            ON p."STORE_ID" = i.store_id AND p."BUSINESS_DATE" = i.business_date
          GROUP BY p."STORE_ID", p."BUSINESS_DATE"
        ),
        online_agg AS (
          SELECT o."STORE_ID" AS store_id, o."BUSINESS_DATE" AS business_date, SUM(o."NET_REVENUE_IDR")::BIGINT AS online_net
          FROM "TB_T_ONLINE_EVENT" o
          INNER JOIN impacted i
            ON o."STORE_ID" = i.store_id AND o."BUSINESS_DATE" = i.business_date
          GROUP BY o."STORE_ID", o."BUSINESS_DATE"
        )
        INSERT INTO "TB_R_DAILY_SALES"
          ("STORE_ID", "BUSINESS_DATE", "POS_NET_REVENUE_IDR", "ONLINE_NET_REVENUE_IDR", "NET_REVENUE_IDR", "UPDATED_AT")
        SELECT
          i.store_id,
          i.business_date,
          COALESCE(p.pos_net, 0),
          COALESCE(o.online_net, 0),
          COALESCE(p.pos_net, 0) + COALESCE(o.online_net, 0),
          now()
        FROM impacted i
        LEFT JOIN pos_agg p ON i.store_id = p.store_id AND i.business_date = p.business_date
        LEFT JOIN online_agg o ON i.store_id = o.store_id AND i.business_date = o.business_date
        ON CONFLICT ("STORE_ID", "BUSINESS_DATE")
        DO UPDATE SET
          "POS_NET_REVENUE_IDR" = EXCLUDED."POS_NET_REVENUE_IDR",
          "ONLINE_NET_REVENUE_IDR" = EXCLUDED."ONLINE_NET_REVENUE_IDR",
          "NET_REVENUE_IDR" = EXCLUDED."NET_REVENUE_IDR",
          "UPDATED_AT" = now()
        RETURNING
          "STORE_ID" AS "storeId",
          TO_CHAR("BUSINESS_DATE", 'YYYY-MM-DD') AS "businessDate",
          "POS_NET_REVENUE_IDR"::BIGINT AS "posNetRevenueIdr",
          "ONLINE_NET_REVENUE_IDR"::BIGINT AS "onlineNetRevenueIdr",
          "NET_REVENUE_IDR"::BIGINT AS "netRevenueIdr"
        `,
        [impactedStoreIds, impactedDates],
      )) as Array<{
        storeId: string;
        businessDate: string;
        posNetRevenueIdr: string;
        onlineNetRevenueIdr: string;
        netRevenueIdr: string;
      }>;

      const changes = computeDailySalesChanges(
        priorMap,
        upsertedRows.map((r) => ({
          storeId: r.storeId,
          businessDate: r.businessDate,
          posNetRevenueIdr: Number(r.posNetRevenueIdr),
          onlineNetRevenueIdr: Number(r.onlineNetRevenueIdr),
          netRevenueIdr: Number(r.netRevenueIdr),
        })),
      );
      changedCount = changes.length;

      for (let i = 0; i < changes.length; i += BATCH_SIZE) {
        const chunk = changes.slice(i, i + BATCH_SIZE);
        const cols = 11;
        const ph: string[] = [];
        const vals: unknown[] = [];
        for (let j = 0; j < chunk.length; j++) {
          const c = chunk[j];
          const b = j * cols;
          ph.push(
            `($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11})`,
          );
          vals.push(
            payload.runId,
            c.storeId,
            c.businessDate,
            c.changeType,
            c.prevPosNetIdr === null ? null : String(c.prevPosNetIdr),
            String(c.newPosNetIdr),
            c.prevOnlineNetIdr === null ? null : String(c.prevOnlineNetIdr),
            String(c.newOnlineNetIdr),
            c.prevNetRevenueIdr === null ? null : String(c.prevNetRevenueIdr),
            String(c.newNetRevenueIdr),
            String(c.deltaNetRevenueIdr),
          );
        }
        await manager.query(
          `
          INSERT INTO "TB_H_DAILY_SALES_CHANGE" (
            "RUN_ID", "STORE_ID", "BUSINESS_DATE", "CHANGE_TYPE",
            "PREV_POS_NET_IDR", "NEW_POS_NET_IDR",
            "PREV_ONLINE_NET_IDR", "NEW_ONLINE_NET_IDR",
            "PREV_NET_REVENUE_IDR", "NEW_NET_REVENUE_IDR",
            "DELTA_NET_REVENUE_IDR"
          )
          VALUES ${ph.join(',')}
          `,
          vals,
        );
      }
    }

    // 6. Mark run SUCCESS atomically with the committed data
    await manager.query(
      `
      UPDATE "TB_H_INGESTION_RUN"
      SET "FINISHED_AT" = now(),
          "STATUS" = 'SUCCESS',
          "IMPACTED_STORE_DAYS" = $2,
          "CHANGED_STORE_DAYS" = $3
      WHERE "RUN_ID" = $1
      `,
      [payload.runId, impactedPairs.size, changedCount],
    );

    // 7. Run post-commit side effects (e.g. Redis cache invalidation) ONLY after Postgres commits
    if (payload.onCommit) {
      const callback = payload.onCommit;
      runOnTransactionCommit(() => {
        void callback();
      });
    }

    return {
      impactedStoreDays: impactedPairs.size,
      changedStoreDays: changedCount,
    };
  }

  private async seedDefaultUsers(): Promise<void> {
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
      await this.dataSource.manager.query(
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

  private async upsertPosLinesBatch(chunk: NormalizedPosLine[]): Promise<void> {
    const numCols = 18;
    const placeholders: string[] = [];
    const params: unknown[] = [];

    for (let i = 0; i < chunk.length; i++) {
      const l = chunk[i];
      const b = i * numCols;
      placeholders.push(
        `($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11},$${b + 12},$${b + 13},$${b + 14},$${b + 15},$${b + 16},$${b + 17},$${b + 18})`,
      );
      params.push(
        l.storeId,
        l.txnId,
        l.lineNo,
        l.posTerminal,
        l.posVersion,
        l.txnTime,
        l.businessDate,
        l.txnType,
        l.sku,
        l.qty,
        String(l.unitPriceIdr),
        String(l.discountAmountIdr),
        String(l.rawAmountIdr),
        String(l.netRevenueIdr),
        l.paymentMethod,
        l.memberId,
        l.sourceFolder,
        l.exportedAt,
      );
    }

    await this.dataSource.manager.query(
      `
      INSERT INTO "TB_T_POS_LINE" (
        "STORE_ID", "TXN_ID", "LINE_NO", "POS_TERMINAL", "POS_VERSION",
        "TXN_TIME", "BUSINESS_DATE", "TXN_TYPE", "SKU", "QTY",
        "UNIT_PRICE_IDR", "DISCOUNT_AMOUNT_IDR", "RAW_AMOUNT_IDR", "NET_REVENUE_IDR",
        "PAYMENT_METHOD", "MEMBER_ID", "SOURCE_FOLDER", "EXPORTED_AT"
      )
      VALUES ${placeholders.join(',')}
      ON CONFLICT ("STORE_ID", "TXN_ID", "LINE_NO")
      DO UPDATE SET
        "POS_TERMINAL" = EXCLUDED."POS_TERMINAL",
        "POS_VERSION" = EXCLUDED."POS_VERSION",
        "TXN_TIME" = EXCLUDED."TXN_TIME",
        "BUSINESS_DATE" = EXCLUDED."BUSINESS_DATE",
        "TXN_TYPE" = EXCLUDED."TXN_TYPE",
        "SKU" = EXCLUDED."SKU",
        "QTY" = EXCLUDED."QTY",
        "UNIT_PRICE_IDR" = EXCLUDED."UNIT_PRICE_IDR",
        "DISCOUNT_AMOUNT_IDR" = EXCLUDED."DISCOUNT_AMOUNT_IDR",
        "RAW_AMOUNT_IDR" = EXCLUDED."RAW_AMOUNT_IDR",
        "NET_REVENUE_IDR" = EXCLUDED."NET_REVENUE_IDR",
        "PAYMENT_METHOD" = EXCLUDED."PAYMENT_METHOD",
        "MEMBER_ID" = EXCLUDED."MEMBER_ID",
        "SOURCE_FOLDER" = EXCLUDED."SOURCE_FOLDER",
        "EXPORTED_AT" = EXCLUDED."EXPORTED_AT"
      WHERE EXCLUDED."EXPORTED_AT" >= "TB_T_POS_LINE"."EXPORTED_AT"
      `,
      params,
    );
  }

  private async upsertOnlineEventsBatch(
    chunk: NormalizedOnlineEvent[],
  ): Promise<void> {
    const numCols = 14;
    const placeholders: string[] = [];
    const params: unknown[] = [];

    for (let i = 0; i < chunk.length; i++) {
      const e = chunk[i];
      const b = i * numCols;
      placeholders.push(
        `($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11},$${b + 12},$${b + 13},$${b + 14})`,
      );
      params.push(
        e.eventId,
        e.eventType,
        e.orderId,
        e.lineNo,
        e.storeId,
        e.eventTimeUtc,
        e.receivedAtUtc,
        e.businessDate,
        e.sku,
        e.qty,
        String(e.grossAmountIdr),
        String(e.taxAmountIdr),
        String(e.netRevenueIdr),
        e.memberId,
      );
    }

    await this.dataSource.manager.query(
      `
      INSERT INTO "TB_T_ONLINE_EVENT" (
        "EVENT_ID", "EVENT_TYPE", "ORDER_ID", "LINE_NO", "STORE_ID",
        "EVENT_TIME_UTC", "RECEIVED_AT_UTC", "BUSINESS_DATE", "SKU", "QTY",
        "GROSS_AMOUNT_IDR", "TAX_AMOUNT_IDR", "NET_REVENUE_IDR", "MEMBER_ID"
      )
      VALUES ${placeholders.join(',')}
      ON CONFLICT ("EVENT_ID")
      DO UPDATE SET
        "EVENT_TYPE" = EXCLUDED."EVENT_TYPE",
        "ORDER_ID" = EXCLUDED."ORDER_ID",
        "LINE_NO" = EXCLUDED."LINE_NO",
        "STORE_ID" = EXCLUDED."STORE_ID",
        "EVENT_TIME_UTC" = EXCLUDED."EVENT_TIME_UTC",
        "RECEIVED_AT_UTC" = EXCLUDED."RECEIVED_AT_UTC",
        "BUSINESS_DATE" = EXCLUDED."BUSINESS_DATE",
        "SKU" = EXCLUDED."SKU",
        "QTY" = EXCLUDED."QTY",
        "GROSS_AMOUNT_IDR" = EXCLUDED."GROSS_AMOUNT_IDR",
        "TAX_AMOUNT_IDR" = EXCLUDED."TAX_AMOUNT_IDR",
        "NET_REVENUE_IDR" = EXCLUDED."NET_REVENUE_IDR",
        "MEMBER_ID" = EXCLUDED."MEMBER_ID"
      WHERE EXCLUDED."RECEIVED_AT_UTC" >= "TB_T_ONLINE_EVENT"."RECEIVED_AT_UTC"
      `,
      params,
    );
  }
}
