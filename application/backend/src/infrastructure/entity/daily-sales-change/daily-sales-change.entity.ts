import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TableEnum } from '../../../domain/enums/tables.enum.js';
import { IngestionRunEntity } from '../ingestion-run/ingestion-run.entity.js';

export type DailySalesChangeType = 'INITIAL' | 'REVISED';

/**
 * Append-only audit ledger of daily store revenue changes.
 * Populated only when a (STORE_ID, BUSINESS_DATE) is initially created
 * or when a late/revised ingestion actually changes POS, Online, or Net revenue.
 */
@Entity(TableEnum.HISTORY_DAILY_SALES_CHANGE)
@Index('IDX_H_DAILY_SALES_STORE_BDATE', ['storeId', 'businessDate', 'recordedAt'])
@Index('IDX_H_DAILY_SALES_RUN_ID', ['runId'])
export class DailySalesChangeEntity {
  @PrimaryGeneratedColumn('increment', { name: 'ID', type: 'bigint' })
  id: string;

  @Column({ name: 'RUN_ID', type: 'uuid' })
  runId: string;

  @ManyToOne(() => IngestionRunEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'RUN_ID', referencedColumnName: 'runId' })
  ingestionRun?: IngestionRunEntity;

  @Column({ name: 'STORE_ID', type: 'varchar', length: 16 })
  storeId: string;

  @Column({ name: 'BUSINESS_DATE', type: 'date' })
  businessDate: string;

  @Column({ name: 'CHANGE_TYPE', type: 'varchar', length: 16 })
  changeType: DailySalesChangeType;

  @Column({ name: 'PREV_POS_NET_IDR', type: 'bigint', nullable: true })
  prevPosNetIdr: string | null;

  @Column({ name: 'NEW_POS_NET_IDR', type: 'bigint' })
  newPosNetIdr: string;

  @Column({ name: 'PREV_ONLINE_NET_IDR', type: 'bigint', nullable: true })
  prevOnlineNetIdr: string | null;

  @Column({ name: 'NEW_ONLINE_NET_IDR', type: 'bigint' })
  newOnlineNetIdr: string;

  @Column({ name: 'PREV_NET_REVENUE_IDR', type: 'bigint', nullable: true })
  prevNetRevenueIdr: string | null;

  @Column({ name: 'NEW_NET_REVENUE_IDR', type: 'bigint' })
  newNetRevenueIdr: string;

  @Column({ name: 'DELTA_NET_REVENUE_IDR', type: 'bigint' })
  deltaNetRevenueIdr: string;

  @Column({
    name: 'RECORDED_AT',
    type: 'timestamptz',
    default: () => 'now()',
  })
  recordedAt: Date;
}
