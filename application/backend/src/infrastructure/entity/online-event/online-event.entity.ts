import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { TableEnum } from '../../../domain/enums/tables.enum.js';
import type { OnlineEventType } from '../../../domain/services/revenue-calculator.service.interface.js';

/**
 * Deduplicated, PII-stripped online order events.
 * UU PDP Compliance: `customer` (email, phone) is deliberately NOT persisted here.
 */
@Entity(TableEnum.TRANSACTION_ONLINE_EVENT)
@Index('IDX_ONLINE_EVENT_STORE_BDATE', ['storeId', 'businessDate'])
@Index('IDX_ONLINE_EVENT_ORDER_LINE', ['orderId', 'lineNo', 'eventType'])
export class OnlineEventEntity {
  @PrimaryColumn({ name: 'EVENT_ID', type: 'varchar', length: 64 })
  eventId: string;

  @Column({ name: 'EVENT_TYPE', type: 'varchar', length: 32 })
  eventType: OnlineEventType;

  @Column({ name: 'ORDER_ID', type: 'varchar', length: 64 })
  orderId: string;

  @Column({ name: 'LINE_NO', type: 'int' })
  lineNo: number;

  @Column({ name: 'STORE_ID', type: 'varchar', length: 16 })
  storeId: string;

  @Column({ name: 'EVENT_TIME_UTC', type: 'timestamptz' })
  eventTimeUtc: Date;

  @Column({ name: 'RECEIVED_AT_UTC', type: 'timestamptz' })
  receivedAtUtc: Date;

  @Column({ name: 'BUSINESS_DATE', type: 'date' })
  businessDate: string;

  @Column({ name: 'SKU', type: 'varchar', length: 32 })
  sku: string;

  @Column({ name: 'QTY', type: 'int' })
  qty: number;

  @Column({ name: 'GROSS_AMOUNT_IDR', type: 'bigint' })
  grossAmountIdr: string;

  @Column({ name: 'TAX_AMOUNT_IDR', type: 'bigint' })
  taxAmountIdr: string;

  @Column({ name: 'NET_REVENUE_IDR', type: 'bigint' })
  netRevenueIdr: string;

  @Column({ name: 'MEMBER_ID', type: 'varchar', length: 32, nullable: true })
  memberId: string | null;
}
