import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { CacheServiceInterface } from '../../domain/cache/cache-service.interface.js';
import { UserRoleEnum } from '../../domain/enums/module-permissions.enum.js';
import type {
  DailySalesPageResult,
  DailySalesRepositoryInterface,
} from '../../domain/repositories/daily-sales/daily-sales.repository.interface.js';
import type { UseCasesInterface } from '../../domain/use-cases/use-cases.interface.js';

export interface AuthenticatedActor {
  sub: string;
  username: string;
  role: UserRoleEnum;
  storeId: string | null;
}

export interface GetDailySalesInput {
  actor: AuthenticatedActor;
  from?: string;
  to?: string;
  storeId?: string;
  page?: number;
  pageSize?: number;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SALES_CACHE_NAMESPACE = 'sales';
const SALES_CACHE_TTL_SECONDS = 300;

export function resolveAuthorizedStoreScope(
  actor: AuthenticatedActor,
  requestedStoreId?: string,
): string | undefined {
  const normalized = requestedStoreId?.trim() || undefined;

  if (actor.role === UserRoleEnum.STORE_MANAGER) {
    if (!actor.storeId) {
      throw new ForbiddenException(
        'Store manager account is not assigned to a store',
      );
    }
    if (normalized && normalized !== actor.storeId) {
      throw new ForbiddenException(
        'Store managers are restricted to their assigned store only',
      );
    }
    return actor.storeId;
  }

  return normalized;
}

export function normalizeDateRange(
  from?: string,
  to?: string,
): { from: string; to: string } {
  const effectiveFrom = from?.trim() || '2026-09-01';
  const effectiveTo = to?.trim() || '2026-09-30';

  if (!ISO_DATE_RE.test(effectiveFrom) || !ISO_DATE_RE.test(effectiveTo)) {
    throw new BadRequestException('Dates must use YYYY-MM-DD format');
  }
  if (effectiveFrom > effectiveTo) {
    throw new BadRequestException('"from" date must not be after "to" date');
  }
  return { from: effectiveFrom, to: effectiveTo };
}

export class GetDailySalesUseCases implements UseCasesInterface {
  constructor(
    private readonly dailySalesRepository: DailySalesRepositoryInterface,
    private readonly cacheService?: CacheServiceInterface,
  ) {}

  async execute(input: GetDailySalesInput): Promise<DailySalesPageResult> {
    const storeId = resolveAuthorizedStoreScope(input.actor, input.storeId);
    const { from, to } = normalizeDateRange(input.from, input.to);

    const page = Math.max(1, Number(input.page) || 1);
    const pageSize = Math.min(200, Math.max(1, Number(input.pageSize) || 30));

    let cacheKey: string | null = null;
    if (this.cacheService) {
      const version = await this.cacheService.getNamespaceVersion(
        SALES_CACHE_NAMESPACE,
      );
      cacheKey = `daily:v${version}:${storeId ?? 'ALL'}:${from}:${to}:${page}:${pageSize}`;
      const cached = await this.cacheService.get<DailySalesPageResult>(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const result = await this.dailySalesRepository.findPaginated({
      from,
      to,
      storeId,
      page,
      pageSize,
    });

    if (this.cacheService && cacheKey) {
      await this.cacheService.set(cacheKey, result, SALES_CACHE_TTL_SECONDS);
    }

    return result;
  }
}
