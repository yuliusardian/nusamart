import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transactional } from 'typeorm-transactional';
import { StoreRepositoryInterface } from '../../../domain/repositories/store/store.repository.interface.js';
import { StoreReference } from '../../../domain/services/revenue-calculator.service.interface.js';
import { StoreEntity } from '../../entity/store/store.entity.js';

@Injectable()
export class StoreRepository implements StoreRepositoryInterface {
  constructor(
    @InjectRepository(StoreEntity)
    private readonly repository: Repository<StoreEntity>,
  ) {}

  async findAllActive(): Promise<StoreReference[]> {
    const rows = await this.repository.find({
      where: { status: 'active' },
      order: { storeId: 'ASC' },
    });
    return rows.map((r) => ({
      storeId: r.storeId,
      storeName: r.storeName,
      city: r.city,
      timezone: r.timezone,
      status: r.status,
      openedDate: String(r.openedDate).slice(0, 10),
    }));
  }

  async findByStoreId(storeId: string): Promise<StoreReference | null> {
    const r = await this.repository.findOne({ where: { storeId } });
    if (!r) return null;
    return {
      storeId: r.storeId,
      storeName: r.storeName,
      city: r.city,
      timezone: r.timezone,
      status: r.status,
      openedDate: String(r.openedDate).slice(0, 10),
    };
  }

  @Transactional()
  async upsertMany(stores: StoreReference[]): Promise<void> {
    if (stores.length === 0) return;
    await this.repository.upsert(stores, ['storeId']);
  }
}
