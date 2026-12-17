import { Column, Entity, PrimaryColumn } from 'typeorm';
import { TableEnum } from '../../../domain/enums/tables.enum.js';

export type IngestionRunStatus = 'RUNNING' | 'SUCCESS' | 'FAILED';

@Entity(TableEnum.HISTORY_INGESTION_RUN)
export class IngestionRunEntity {
  @PrimaryColumn({ name: 'RUN_ID', type: 'uuid' })
  runId: string;

  @Column({ name: 'STARTED_AT', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'FINISHED_AT', type: 'timestamptz', nullable: true })
  finishedAt: Date | null;

  @Column({ name: 'STATUS', type: 'varchar', length: 16 })
  status: IngestionRunStatus;

  @Column({ name: 'POS_FILES_COUNT', type: 'int', default: 0 })
  posFilesCount: number;

  @Column({ name: 'POS_RAW_ROWS', type: 'int', default: 0 })
  posRawRows: number;

  @Column({ name: 'POS_UNIQUE_ROWS', type: 'int', default: 0 })
  posUniqueRows: number;

  @Column({ name: 'ONLINE_RAW_ROWS', type: 'int', default: 0 })
  onlineRawRows: number;

  @Column({ name: 'ONLINE_UNIQUE_ROWS', type: 'int', default: 0 })
  onlineUniqueRows: number;

  @Column({ name: 'IMPACTED_STORE_DAYS', type: 'int', default: 0 })
  impactedStoreDays: number;

  @Column({ name: 'CHANGED_STORE_DAYS', type: 'int', default: 0 })
  changedStoreDays: number;

  @Column({ name: 'ERROR_MESSAGE', type: 'text', nullable: true })
  errorMessage: string | null;
}
