import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { ClsModule } from 'nestjs-cls';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AUTH_SERVICE } from '../src/domain/auth/auth-token.service.interface.js';
import { UserRoleEnum } from '../src/domain/enums/module-permissions.enum.js';
import { UserModel } from '../src/domain/model/user/user.model.js';
import type {
  DailySalesExportRow,
  DailySalesFilter,
  DailySalesPageResult,
  DailySalesRepositoryInterface,
} from '../src/domain/repositories/daily-sales/daily-sales.repository.interface.js';
import type { StoreRepositoryInterface } from '../src/domain/repositories/store/store.repository.interface.js';
import { RevenueCalculatorService } from '../src/domain/services/revenue-calculator.service.js';
import type {
  DailySalesAggregate,
  StoreReference,
} from '../src/domain/services/revenue-calculator.service.interface.js';
import { AuthController } from '../src/infrastructure/controllers/auth/auth.controller.js';
import { HealthController } from '../src/infrastructure/controllers/health/health.controller.js';
import { SalesController } from '../src/infrastructure/controllers/sales/sales.controller.js';
import { StoresController } from '../src/infrastructure/controllers/stores/stores.controller.js';
import { PasetoService } from '../src/infrastructure/auth/paseto/paseto.service.js';
import { AuthConfigService } from '../src/infrastructure/config/auth/auth-config.service.js';
import { AuthGuard } from '../src/infrastructure/guards/auth.guard.js';
import { ModulePermissionsGuard } from '../src/infrastructure/guards/module-permissions.guard.js';
import { loadAllNormalizedData } from '../src/infrastructure/ingestion/file-data-loader.js';
import { UseCasesProxy } from '../src/infrastructure/use-cases-proxy/use-cases-proxy.js';
import { AuthLoginUseCases } from '../src/use-cases/auth/auth-login.use-cases.js';
import { ExportDailySalesUseCases } from '../src/use-cases/sales/export-daily-sales.use-cases.js';
import { GetDailySalesUseCases } from '../src/use-cases/sales/get-daily-sales.use-cases.js';
import { ListStoresUseCases } from '../src/use-cases/store/list-stores.use-cases.js';

function makeUser(opts: {
  id: string;
  username: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRoleEnum;
  storeId: string | null;
}): UserModel {
  const u = new UserModel();
  u.id = opts.id;
  u.username = opts.username;
  u.name = opts.name;
  u.email = opts.email;
  u.password = opts.passwordHash;
  u.phone = null;
  u.role = opts.role;
  u.storeId = opts.storeId;
  u.isActive = true;
  return u;
}

function buildFixtureDataset(): {
  stores: Map<string, StoreReference>;
  allDaily: DailySalesAggregate[];
} {
  const stores = new Map<string, StoreReference>([
    [
      'S001',
      {
        storeId: 'S001',
        storeName: 'NusaMart Flagship Jakarta',
        city: 'Jakarta',
        timezone: 'WIB',
        status: 'active',
        openedDate: '2014-03-01',
      },
    ],
    [
      'S017',
      {
        storeId: 'S017',
        storeName: 'NusaMart Manokwari',
        city: 'Manokwari',
        timezone: 'WIT',
        status: 'active',
        openedDate: '2023-11-01',
      },
    ],
  ]);

  const allDaily: DailySalesAggregate[] = [
    {
      storeId: 'S001',
      businessDate: '2026-09-14',
      posNetRevenueIdr: 50_000_000,
      onlineNetRevenueIdr: 25_000_000,
      netRevenueIdr: 75_000_000,
    },
    {
      storeId: 'S017',
      businessDate: '2026-09-14',
      posNetRevenueIdr: 6_034_200,
      onlineNetRevenueIdr: 2_894_000,
      netRevenueIdr: 8_928_200,
    },
  ];
  return { stores, allDaily };
}

describe('NusaMart Store Portal API (e2e — PASETO + RBAC + API Contract)', () => {
  let app: INestApplication;
  let financeToken: string;
  let s017Token: string;
  let usingFullDataset = false;

  beforeAll(async () => {
    const calc = new RevenueCalculatorService();
    const dataDir = resolve(process.cwd(), '../../candidate/data');

    let stores: Map<string, StoreReference>;
    let allDaily: DailySalesAggregate[];

    if (existsSync(dataDir)) {
      usingFullDataset = true;
      const loaded = loadAllNormalizedData(dataDir, calc);
      stores = loaded.stores;
      allDaily = calc.aggregateDailySales(loaded.posLines, loaded.onlineEvents);
    } else {
      const fixture = buildFixtureDataset();
      stores = fixture.stores;
      allDaily = fixture.allDaily;
    }

    const passwordHash = await bcrypt.hash('P@ssw0rd', 4);
    const users = [
      makeUser({
        id: '00000000-0000-4000-8000-000000000001',
        username: 'finance',
        name: 'Ratna Wijaya',
        email: 'finance@nusamart.co.id',
        passwordHash,
        role: UserRoleEnum.FINANCE,
        storeId: null,
      }),
      makeUser({
        id: '00000000-0000-4000-8000-000000000002',
        username: 'manager.s017',
        name: 'Yohana Wanggai',
        email: 'manager.s017@nusamart.co.id',
        passwordHash,
        role: UserRoleEnum.STORE_MANAGER,
        storeId: 'S017',
      }),
    ];

    const storeRepo: StoreRepositoryInterface = {
      findAllActive: async () =>
        Array.from(stores.values()).sort((a, b) =>
          a.storeId.localeCompare(b.storeId),
        ),
      findByStoreId: async (id: string) => stores.get(id) ?? null,
      upsertMany: async () => {},
    };

    const dailySalesRepo: DailySalesRepositoryInterface = {
      findPaginated: async (
        filter: DailySalesFilter,
      ): Promise<DailySalesPageResult> => {
        const filtered = allDaily
          .filter(
            (r) =>
              r.businessDate >= filter.from &&
              r.businessDate <= filter.to &&
              (!filter.storeId || r.storeId === filter.storeId),
          )
          .sort((a, b) => {
            if (a.businessDate !== b.businessDate)
              return b.businessDate.localeCompare(a.businessDate);
            return a.storeId.localeCompare(b.storeId);
          });

        const totalNetRevenueIdr = filtered.reduce(
          (s, r) => s + r.netRevenueIdr,
          0,
        );
        const totalPosNetRevenueIdr = filtered.reduce(
          (s, r) => s + r.posNetRevenueIdr,
          0,
        );
        const totalOnlineNetRevenueIdr = filtered.reduce(
          (s, r) => s + r.onlineNetRevenueIdr,
          0,
        );
        const storeCount = new Set(filtered.map((r) => r.storeId)).size;
        const start = (filter.page - 1) * filter.pageSize;
        const pageSlice = filtered.slice(start, start + filter.pageSize);

        return {
          data: pageSlice.map((r) => {
            const st: StoreReference | undefined = stores.get(r.storeId);
            return {
              ...r,
              storeName: st?.storeName ?? r.storeId,
              timezone: st?.timezone ?? 'WIB',
            };
          }),
          meta: {
            timestamp: new Date().toISOString(),
            summary: {
              totalNetRevenueIdr,
              totalPosNetRevenueIdr,
              totalOnlineNetRevenueIdr,
              rowCount: filtered.length,
              storeCount,
            },
            pagination: {
              page: filter.page,
              pageSize: filter.pageSize,
              totalItems: filtered.length,
              totalPages: Math.max(
                1,
                Math.ceil(filtered.length / filter.pageSize),
              ),
            },
          },
        };
      },
      findForExport: async (filter): Promise<DailySalesExportRow[]> =>
        allDaily
          .filter(
            (r) =>
              r.businessDate >= filter.from &&
              r.businessDate <= filter.to &&
              (!filter.storeId || r.storeId === filter.storeId),
          )
          .map((r) => {
            const st = stores.get(r.storeId);
            return {
              storeId: r.storeId,
              storeName: st?.storeName ?? r.storeId,
              timezone: st?.timezone ?? 'WIB',
              businessDate: r.businessDate,
              posNetRevenueIdr: r.posNetRevenueIdr,
              onlineNetRevenueIdr: r.onlineNetRevenueIdr,
              netRevenueIdr: r.netRevenueIdr,
            };
          }),
    };

    const userRepo = {
      findByUsernameOrEmail: async (id: string) =>
        users.find((u) => u.username === id || u.email === id) ?? null,
    } as any;

    const bcryptSvc = {
      compare: (plain: string, hash: string) => bcrypt.compare(plain, hash),
      hash: (plain: string) => bcrypt.hash(plain, 4),
    };

    const pasetoService = new PasetoService({
      getPasetoSecretKeyHex: () =>
        '4f8a9c12e7b305d6a1f284c90e3b7d51a6c8e0f24b9d1357c8a0e2f4b6d8a1c3',
    } as AuthConfigService);

    const moduleRef = await Test.createTestingModule({
      imports: [
        ClsModule.forRoot({
          global: true,
          middleware: { mount: true },
        }),
      ],
      controllers: [
        AuthController,
        StoresController,
        SalesController,
        HealthController,
      ],
      providers: [
        { provide: AUTH_SERVICE, useValue: pasetoService },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: ModulePermissionsGuard },
        {
          provide: AuthLoginUseCases.name,
          useValue: new UseCasesProxy(
            new AuthLoginUseCases(userRepo, storeRepo, bcryptSvc, pasetoService),
          ),
        },
        {
          provide: GetDailySalesUseCases.name,
          useValue: new UseCasesProxy(new GetDailySalesUseCases(dailySalesRepo)),
        },
        {
          provide: ExportDailySalesUseCases.name,
          useValue: new UseCasesProxy(
            new ExportDailySalesUseCases(dailySalesRepo, calc),
          ),
        },
        {
          provide: ListStoresUseCases.name,
          useValue: new UseCasesProxy(new ListStoresUseCases(storeRepo)),
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  }, 30_000);

  afterAll(async () => {
    await app?.close();
  });

  it('allows public health check and blocks unauthenticated API calls with 401', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
    await request(app.getHttpServer()).get('/api/sales/daily').expect(401);
    await request(app.getHttpServer())
      .get('/api/sales/daily/export')
      .expect(401);
    await request(app.getHttpServer()).get('/api/stores').expect(401);
  });

  it('satisfies /api/auth/login and /api/auth/me frontend contract with PASETO v3.local', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'finance', password: 'wrong' })
      .expect(401);

    const finRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'finance', password: 'P@ssw0rd' })
      .expect(200);

    expect(finRes.body).toEqual(
      expect.objectContaining({
        status: expect.objectContaining({ code: 200 }),
        data: expect.objectContaining({
          accessToken: expect.stringMatching(/^v3\.local\./),
          user: expect.objectContaining({
            id: expect.any(String),
            username: 'finance',
            fullName: expect.any(String),
            role: 'finance',
            storeId: null,
          }),
        }),
        meta: expect.objectContaining({ timestamp: expect.any(String) }),
      }),
    );
    financeToken = finRes.body.data.accessToken;

    const mgrRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'manager.s017', password: 'P@ssw0rd' })
      .expect(200);
    expect(mgrRes.body.data.user).toEqual(
      expect.objectContaining({
        role: 'store_manager',
        storeId: 'S017',
        storeName: 'NusaMart Manokwari',
        timezone: 'WIT',
      }),
    );
    s017Token = mgrRes.body.data.accessToken;

    const meRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${s017Token}`)
      .expect(200);
    expect(meRes.body.data).toEqual(
      expect.objectContaining({
        username: 'manager.s017',
        role: 'store_manager',
        storeId: 'S017',
        timezone: 'WIT',
      }),
    );
  });

  it('enforces strict RBAC isolation for store_manager S017 and matches Yohana ticket exact figure', async () => {
    await request(app.getHttpServer())
      .get('/api/stores')
      .set('Authorization', `Bearer ${s017Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/sales/daily?storeId=S001')
      .set('Authorization', `Bearer ${s017Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/sales/daily/export?storeId=S001')
      .set('Authorization', `Bearer ${s017Token}`)
      .expect(403);

    // Store manager omits storeId; backend derives S017 from encrypted PASETO token
    const res = await request(app.getHttpServer())
      .get('/api/sales/daily?from=2026-09-14&to=2026-09-14')
      .set('Authorization', `Bearer ${s017Token}`)
      .expect(200);

    expect(res.headers['cache-control']).toContain('private');
    expect(res.body).toEqual(
      expect.objectContaining({
        status: expect.objectContaining({ code: 200 }),
        data: [
          expect.objectContaining({
            storeId: 'S017',
            storeName: 'NusaMart Manokwari',
            timezone: 'WIT',
            businessDate: '2026-09-14',
            posNetRevenueIdr: 6_034_200,
            onlineNetRevenueIdr: 2_894_000,
            netRevenueIdr: 8_928_200,
          }),
        ],
        meta: expect.objectContaining({
          timestamp: expect.any(String),
          summary: expect.objectContaining({
            totalNetRevenueIdr: 8_928_200,
            rowCount: 1,
            storeCount: 1,
          }),
          pagination: {
            page: 1,
            pageSize: 30,
            totalItems: 1,
            totalPages: 1,
          },
        }),
      }),
    );
  });

  it('satisfies Finance Shape B contract, standard 3-col CSV, and detailed 7-col CSV', async () => {
    const storesRes = await request(app.getHttpServer())
      .get('/api/stores')
      .set('Authorization', `Bearer ${financeToken}`)
      .expect(200);
    expect(Array.isArray(storesRes.body.data)).toBe(true);
    expect(storesRes.body.data[0]).toEqual(
      expect.objectContaining({
        storeId: expect.any(String),
        storeName: expect.any(String),
        city: expect.any(String),
        timezone: expect.stringMatching(/^(WIB|WITA|WIT)$/),
      }),
    );

    const salesRes = await request(app.getHttpServer())
      .get('/api/sales/daily?from=2026-09-01&to=2026-09-30&pageSize=30')
      .set('Authorization', `Bearer ${financeToken}`)
      .expect(200);
    expect(Array.isArray(salesRes.body.data)).toBe(true);

    const stdCsvRes = await request(app.getHttpServer())
      .get('/api/sales/daily/export?from=2026-09-01&to=2026-09-30')
      .set('Authorization', `Bearer ${financeToken}`)
      .expect(200);
    expect(stdCsvRes.headers['content-type']).toContain('text/csv');
    expect(stdCsvRes.headers['content-disposition']).toContain('daily_sales.csv');
    const stdLines = stdCsvRes.text.trim().split('\n');
    expect(stdLines[0]).toBe('store_id,business_date,net_revenue_idr');
    expect(stdLines).toContain('S017,2026-09-14,8928200');

    const detailedCsvRes = await request(app.getHttpServer())
      .get('/api/sales/daily/export?from=2026-09-14&to=2026-09-14&format=detailed')
      .set('Authorization', `Bearer ${financeToken}`)
      .expect(200);
    expect(detailedCsvRes.headers['content-disposition']).toContain(
      'daily_sales_detailed.csv',
    );
    const detLines = detailedCsvRes.text.trim().split('\n');
    expect(detLines[0]).toBe(
      'store_id,store_name,timezone,business_date,pos_net_revenue_idr,online_net_revenue_idr,net_revenue_idr',
    );
    expect(detLines).toContain(
      'S017,NusaMart Manokwari,WIT,2026-09-14,6034200,2894000,8928200',
    );

    if (usingFullDataset) {
      expect(storesRes.body.data).toHaveLength(40);
      expect(salesRes.body.meta.summary.totalNetRevenueIdr).toBe(16_705_323_500);
      expect(salesRes.body.meta.summary.storeCount).toBe(40);
      expect(salesRes.body.meta.pagination.totalItems).toBe(1200);
      expect(salesRes.body.meta.pagination.totalPages).toBe(40);
      expect(stdLines).toHaveLength(1201);
    }
  });
});
