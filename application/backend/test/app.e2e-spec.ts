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

describe('NusaMart Store Portal API (e2e — PASETO + RBAC + Real Dataset)', () => {
  let app: INestApplication;
  let financeToken: string;
  let s017Token: string;

  beforeAll(async () => {
    const calc = new RevenueCalculatorService();
    const dataDir = resolve(process.cwd(), '../../candidate/data');
    const { stores, posLines, onlineEvents } = loadAllNormalizedData(
      dataDir,
      calc,
    );
    const allDaily: DailySalesAggregate[] = calc.aggregateDailySales(
      posLines,
      onlineEvents,
    );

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
              totalPages: Math.max(1, Math.ceil(filtered.length / filter.pageSize)),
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
          .map((r) => ({
            storeId: r.storeId,
            businessDate: r.businessDate,
            netRevenueIdr: r.netRevenueIdr,
          })),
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
  });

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

  it('authenticates users with encrypted PASETO v3.local tokens and rejects bad passwords', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'finance', password: 'wrong' })
      .expect(401);

    const finRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'finance', password: 'P@ssw0rd' })
      .expect(200);
    expect(finRes.body.data.accessToken).toMatch(/^v3\.local\./);
    expect(finRes.body.data.user.role).toBe('finance');
    financeToken = finRes.body.data.accessToken;

    const mgrRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'manager.s017', password: 'P@ssw0rd' })
      .expect(200);
    expect(mgrRes.body.data.accessToken).toMatch(/^v3\.local\./);
    expect(mgrRes.body.data.user.storeId).toBe('S017');
    expect(mgrRes.body.data.user.timezone).toBe('WIT');
    s017Token = mgrRes.body.data.accessToken;
  });

  it('enforces strict RBAC isolation for store_manager S017 and matches Yohana ticket exact figure', async () => {
    // Store manager cannot list all stores
    await request(app.getHttpServer())
      .get('/api/stores')
      .set('Authorization', `Bearer ${s017Token}`)
      .expect(403);

    // Store manager cannot peek at S001 revenue or CSV export
    await request(app.getHttpServer())
      .get('/api/sales/daily?storeId=S001')
      .set('Authorization', `Bearer ${s017Token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/sales/daily/export?storeId=S001')
      .set('Authorization', `Bearer ${s017Token}`)
      .expect(403);

    // Store manager viewing own store on 2026-09-14 (WITHOUT passing storeId) sees exact IDR 8,928,200
    const res = await request(app.getHttpServer())
      .get('/api/sales/daily?from=2026-09-14&to=2026-09-14')
      .set('Authorization', `Bearer ${s017Token}`)
      .expect(200);

    expect(res.headers['cache-control']).toContain('private');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].storeId).toBe('S017');
    expect(res.body.data[0].netRevenueIdr).toBe(8_928_200);
    expect(res.body.meta.pagination.totalItems).toBe(1);
    expect(res.body.meta.summary.totalNetRevenueIdr).toBe(8_928_200);
  });

  it('allows finance to view all 40 stores, verify IDR 16.705B total, and export daily_sales.csv', async () => {
    const storesRes = await request(app.getHttpServer())
      .get('/api/stores')
      .set('Authorization', `Bearer ${financeToken}`)
      .expect(200);
    expect(storesRes.body.data).toHaveLength(40);

    const salesRes = await request(app.getHttpServer())
      .get('/api/sales/daily?from=2026-09-01&to=2026-09-30&pageSize=30')
      .set('Authorization', `Bearer ${financeToken}`)
      .expect(200);
    expect(Array.isArray(salesRes.body.data)).toBe(true);
    expect(salesRes.body.data).toHaveLength(30);
    expect(salesRes.body.meta.summary.totalNetRevenueIdr).toBe(16_705_323_500);
    expect(salesRes.body.meta.summary.storeCount).toBe(40);
    expect(salesRes.body.meta.pagination.totalItems).toBe(1200);
    expect(salesRes.body.meta.pagination.totalPages).toBe(40);

    const csvRes = await request(app.getHttpServer())
      .get('/api/sales/daily/export?from=2026-09-01&to=2026-09-30')
      .set('Authorization', `Bearer ${financeToken}`)
      .expect(200);

    expect(csvRes.headers['content-type']).toContain('text/csv');
    const lines = csvRes.text.trim().split('\n');
    expect(lines[0]).toBe('store_id,business_date,net_revenue_idr');
    expect(lines).toHaveLength(1201);
    expect(lines).toContain('S017,2026-09-14,8928200');
  });
});
