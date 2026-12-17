import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  DailySalesExportRow,
  DailySalesFilter,
  DailySalesPageResult,
  DailySalesRepositoryInterface,
} from '../../../domain/repositories/daily-sales/daily-sales.repository.interface.js';
import { DailySalesEntity } from '../../entity/daily-sales/daily-sales.entity.js';

@Injectable()
export class DailySalesRepository implements DailySalesRepositoryInterface {
  constructor(
    @InjectRepository(DailySalesEntity)
    private readonly repository: Repository<DailySalesEntity>,
  ) {}

  async findPaginated(filter: DailySalesFilter): Promise<DailySalesPageResult> {
    const offset = (filter.page - 1) * filter.pageSize;

    const rowsQb = this.repository
      .createQueryBuilder('ds')
      .innerJoinAndSelect('ds.store', 'st')
      .where('ds.businessDate >= :from AND ds.businessDate <= :to', {
        from: filter.from,
        to: filter.to,
      })
      .orderBy('ds.businessDate', 'DESC')
      .addOrderBy('ds.storeId', 'ASC')
      .skip(offset)
      .take(filter.pageSize);

    const summaryQb = this.repository
      .createQueryBuilder('ds')
      .select('COALESCE(SUM(ds.netRevenueIdr), 0)', 'totalNet')
      .addSelect('COALESCE(SUM(ds.posNetRevenueIdr), 0)', 'totalPos')
      .addSelect('COALESCE(SUM(ds.onlineNetRevenueIdr), 0)', 'totalOnline')
      .addSelect('COUNT(*)', 'rowCount')
      .addSelect('COUNT(DISTINCT ds.storeId)', 'storeCount')
      .where('ds.businessDate >= :from AND ds.businessDate <= :to', {
        from: filter.from,
        to: filter.to,
      });

    if (filter.storeId) {
      rowsQb.andWhere('ds.storeId = :storeId', { storeId: filter.storeId });
      summaryQb.andWhere('ds.storeId = :storeId', { storeId: filter.storeId });
    }

    // Execute summary aggregation and paginated slice concurrently to halve DB TTFB
    const [summaryRaw, rows] = await Promise.all([
      summaryQb.getRawOne<{
        totalNet: string;
        totalPos: string;
        totalOnline: string;
        rowCount: string;
        storeCount: string;
      }>(),
      rowsQb.getMany(),
    ]);

    const totalItems = Number(summaryRaw?.rowCount ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalItems / filter.pageSize));

    return {
      data: rows.map((row) => ({
        storeId: row.storeId,
        storeName: row.store?.storeName ?? row.storeId,
        timezone: row.store?.timezone ?? 'WIB',
        businessDate: String(row.businessDate).slice(0, 10),
        posNetRevenueIdr: Number(row.posNetRevenueIdr),
        onlineNetRevenueIdr: Number(row.onlineNetRevenueIdr),
        netRevenueIdr: Number(row.netRevenueIdr),
      })),
      meta: {
        timestamp: new Date().toISOString(),
        summary: {
          totalNetRevenueIdr: Number(summaryRaw?.totalNet ?? 0),
          totalPosNetRevenueIdr: Number(summaryRaw?.totalPos ?? 0),
          totalOnlineNetRevenueIdr: Number(summaryRaw?.totalOnline ?? 0),
          rowCount: totalItems,
          storeCount: Number(summaryRaw?.storeCount ?? 0),
        },
        pagination: {
          page: filter.page,
          pageSize: filter.pageSize,
          totalItems,
          totalPages,
        },
      },
    };
  }

  async findForExport(filter: {
    from: string;
    to: string;
    storeId?: string;
  }): Promise<DailySalesExportRow[]> {
    const qb = this.repository
      .createQueryBuilder('ds')
      .innerJoinAndSelect('ds.store', 'st')
      .where('ds.businessDate >= :from AND ds.businessDate <= :to', {
        from: filter.from,
        to: filter.to,
      })
      .orderBy('ds.storeId', 'ASC')
      .addOrderBy('ds.businessDate', 'ASC');

    if (filter.storeId) {
      qb.andWhere('ds.storeId = :storeId', { storeId: filter.storeId });
    }

    const rows = await qb.getMany();
    return rows.map((r) => ({
      storeId: r.storeId,
      storeName: r.store?.storeName ?? r.storeId,
      timezone: r.store?.timezone ?? 'WIB',
      businessDate: String(r.businessDate).slice(0, 10),
      posNetRevenueIdr: Number(r.posNetRevenueIdr),
      onlineNetRevenueIdr: Number(r.onlineNetRevenueIdr),
      netRevenueIdr: Number(r.netRevenueIdr),
    }));
  }
}
