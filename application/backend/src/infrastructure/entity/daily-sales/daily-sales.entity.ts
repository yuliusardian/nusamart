import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TableEnum } from '../../../domain/enums/tables.enum.js';
import { StoreEntity } from '../store/store.entity.js';

@Entity(TableEnum.REPORT_DAILY_SALES)
@Index('IDX_DAILY_SALES_BDATE', ['businessDate'])
export class DailySalesEntity {
  @PrimaryColumn({ name: 'STORE_ID', type: 'varchar', length: 16 })
  storeId: string;

  @PrimaryColumn({ name: 'BUSINESS_DATE', type: 'date' })
  businessDate: string;

  @ManyToOne(() => StoreEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'STORE_ID', referencedColumnName: 'storeId' })
  store?: StoreEntity;

  @Column({ name: 'POS_NET_REVENUE_IDR', type: 'bigint', default: '0' })
  posNetRevenueIdr: string;

  @Column({ name: 'ONLINE_NET_REVENUE_IDR', type: 'bigint', default: '0' })
  onlineNetRevenueIdr: string;

  @Column({ name: 'NET_REVENUE_IDR', type: 'bigint', default: '0' })
  netRevenueIdr: string;

  @UpdateDateColumn({ name: 'UPDATED_AT' })
  updatedAt: Date;
}
