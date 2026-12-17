import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { UserRoleEnum } from '../../src/domain/enums/module-permissions.enum.js';
import type { DailySalesRepositoryInterface } from '../../src/domain/repositories/daily-sales/daily-sales.repository.interface.js';
import { RevenueCalculatorService } from '../../src/domain/services/revenue-calculator.service.js';
import { ExportDailySalesUseCases } from '../../src/use-cases/sales/export-daily-sales.use-cases.js';
import { GetDailySalesUseCases } from '../../src/use-cases/sales/get-daily-sales.use-cases.js';

function createMockRepo(): DailySalesRepositoryInterface {
  return {
    findPaginated: vi.fn().mockResolvedValue({
      data: [],
      meta: {
        timestamp: new Date().toISOString(),
        summary: {
          totalNetRevenueIdr: 0,
          totalPosNetRevenueIdr: 0,
          totalOnlineNetRevenueIdr: 0,
          rowCount: 0,
          storeCount: 0,
        },
        pagination: {
          page: 1,
          pageSize: 30,
          totalItems: 0,
          totalPages: 1,
        },
      },
    }),
    findForExport: vi.fn().mockResolvedValue([
      {
        storeId: 'S017',
        storeName: 'NusaMart Manokwari',
        timezone: 'WIT',
        businessDate: '2026-09-14',
        posNetRevenueIdr: 6034200,
        onlineNetRevenueIdr: 2894000,
        netRevenueIdr: 8928200,
      },
    ]),
  };
}

describe('Sales Use Cases RBAC & Validation', () => {
  it('forces store_manager scope to their assigned storeId when storeId is omitted', async () => {
    const repo = createMockRepo();
    const uc = new GetDailySalesUseCases(repo);

    await uc.execute({
      actor: {
        sub: 'u1',
        username: 'manager.s017',
        role: UserRoleEnum.STORE_MANAGER,
        storeId: 'S017',
      },
      from: '2026-09-01',
      to: '2026-09-30',
    });

    expect(repo.findPaginated).toHaveBeenCalledWith({
      from: '2026-09-01',
      to: '2026-09-30',
      storeId: 'S017',
      page: 1,
      pageSize: 30,
    });
  });

  it('rejects store_manager attempting to access another store', async () => {
    const repo = createMockRepo();
    const getUc = new GetDailySalesUseCases(repo);
    const exportUc = new ExportDailySalesUseCases(
      repo,
      new RevenueCalculatorService(),
    );

    const actor = {
      sub: 'u1',
      username: 'manager.s017',
      role: UserRoleEnum.STORE_MANAGER,
      storeId: 'S017',
    };

    await expect(
      getUc.execute({ actor, storeId: 'S001' }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      exportUc.execute({ actor, storeId: 'S001' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows finance to query all stores or filter a specific store', async () => {
    const repo = createMockRepo();
    const uc = new GetDailySalesUseCases(repo);
    const financeActor = {
      sub: 'u0',
      username: 'finance',
      role: UserRoleEnum.FINANCE,
      storeId: null,
    };

    await uc.execute({ actor: financeActor });
    expect(repo.findPaginated).toHaveBeenCalledWith(
      expect.objectContaining({ storeId: undefined }),
    );

    await uc.execute({ actor: financeActor, storeId: 'S001' });
    expect(repo.findPaginated).toHaveBeenCalledWith(
      expect.objectContaining({ storeId: 'S001' }),
    );
  });

  it('rejects invalid date ranges', async () => {
    const repo = createMockRepo();
    const uc = new GetDailySalesUseCases(repo);
    const financeActor = {
      sub: 'u0',
      username: 'finance',
      role: UserRoleEnum.FINANCE,
      storeId: null,
    };

    await expect(
      uc.execute({ actor: financeActor, from: '2026-09-30', to: '2026-09-01' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('serves cached responses on cache hit and populates cache on miss', async () => {
    const repo = createMockRepo();
    const store = new Map<string, unknown>();
    const mockCache = {
      get: vi.fn(async <T>(k: string) => (store.get(k) as T) ?? null),
      set: vi.fn(async (k: string, v: unknown) => {
        store.set(k, v);
      }),
      getNamespaceVersion: vi.fn(async () => '1'),
      bumpNamespaceVersion: vi.fn(async () => undefined),
    };
    const uc = new GetDailySalesUseCases(repo, mockCache);
    const actor = {
      sub: 'u1',
      username: 'manager.s017',
      role: UserRoleEnum.STORE_MANAGER,
      storeId: 'S017',
    };

    await uc.execute({ actor });
    await uc.execute({ actor });

    expect(repo.findPaginated).toHaveBeenCalledTimes(1);
    expect(mockCache.set).toHaveBeenCalledTimes(1);
  });

  it('exports strict 3-column CSV by default and 7-column detailed CSV when requested', async () => {
    const repo = createMockRepo();
    const uc = new ExportDailySalesUseCases(
      repo,
      new RevenueCalculatorService(),
    );
    const actor = {
      sub: 'u0',
      username: 'finance',
      role: UserRoleEnum.FINANCE,
      storeId: null,
    };

    const standardCsv = await uc.execute({ actor });
    expect(standardCsv.trim().split('\n')[0]).toBe(
      'store_id,business_date,net_revenue_idr',
    );

    const detailedCsv = await uc.execute({ actor, format: 'detailed' });
    expect(detailedCsv.trim().split('\n')[0]).toBe(
      'store_id,store_name,timezone,business_date,pos_net_revenue_idr,online_net_revenue_idr,net_revenue_idr',
    );
    expect(detailedCsv).toContain('NusaMart Manokwari');
  });
});
