import { Column, Entity, PrimaryColumn } from 'typeorm';
import { TableEnum } from '../../../domain/enums/tables.enum.js';
import type { StoreTimezone } from '../../../domain/services/revenue-calculator.service.interface.js';

@Entity(TableEnum.MASTER_STORE)
export class StoreEntity {
  @PrimaryColumn({ name: 'STORE_ID', type: 'varchar', length: 16 })
  storeId: string;

  @Column({ name: 'STORE_NAME', type: 'varchar', length: 120 })
  storeName: string;

  @Column({ name: 'CITY', type: 'varchar', length: 80 })
  city: string;

  @Column({ name: 'TIMEZONE', type: 'varchar', length: 8 })
  timezone: StoreTimezone;

  @Column({ name: 'STATUS', type: 'varchar', length: 16, default: 'active' })
  status: string;

  @Column({ name: 'OPENED_DATE', type: 'date' })
  openedDate: string;
}
