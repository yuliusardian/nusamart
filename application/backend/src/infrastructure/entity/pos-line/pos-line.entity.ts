import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { TableEnum } from '../../../domain/enums/tables.enum.js';
import type { PosTxnType } from '../../../domain/services/revenue-calculator.service.interface.js';

/**
 * Deduplicated, PII-stripped POS transaction lines.
 * UU PDP Compliance: `cashier_note` is deliberately NOT persisted here.
 */
@Entity(TableEnum.TRANSACTION_POS_LINE)
@Unique('UQ_POS_LINE_STORE_TXN_LINE', ['storeId', 'txnId', 'lineNo'])
@Index('IDX_POS_LINE_STORE_BDATE', ['storeId', 'businessDate'])
export class PosLineEntity {
  @PrimaryGeneratedColumn('increment', { name: 'ID', type: 'bigint' })
  id: string;

  @Column({ name: 'STORE_ID', type: 'varchar', length: 16 })
  storeId: string;

  @Column({ name: 'TXN_ID', type: 'varchar', length: 64 })
  txnId: string;

  @Column({ name: 'LINE_NO', type: 'int' })
  lineNo: number;

  @Column({ name: 'POS_TERMINAL', type: 'varchar', length: 16 })
  posTerminal: string;

  @Column({ name: 'POS_VERSION', type: 'varchar', length: 16 })
  posVersion: string;

  @Column({ name: 'TXN_TIME', type: 'varchar', length: 32 })
  txnTime: string;

  @Column({ name: 'BUSINESS_DATE', type: 'date' })
  businessDate: string;

  @Column({ name: 'TXN_TYPE', type: 'varchar', length: 16 })
  txnType: PosTxnType;

  @Column({ name: 'SKU', type: 'varchar', length: 32 })
  sku: string;

  @Column({ name: 'QTY', type: 'int' })
  qty: number;

  @Column({ name: 'UNIT_PRICE_IDR', type: 'bigint' })
  unitPriceIdr: string;

  @Column({ name: 'DISCOUNT_AMOUNT_IDR', type: 'bigint', default: '0' })
  discountAmountIdr: string;

  @Column({ name: 'RAW_AMOUNT_IDR', type: 'bigint' })
  rawAmountIdr: string;

  @Column({ name: 'NET_REVENUE_IDR', type: 'bigint' })
  netRevenueIdr: string;

  @Column({ name: 'PAYMENT_METHOD', type: 'varchar', length: 32 })
  paymentMethod: string;

  @Column({ name: 'MEMBER_ID', type: 'varchar', length: 32, nullable: true })
  memberId: string | null;

  @Column({ name: 'SOURCE_FOLDER', type: 'varchar', length: 32 })
  sourceFolder: string;

  @Column({ name: 'EXPORTED_AT', type: 'timestamptz' })
  exportedAt: Date;
}
