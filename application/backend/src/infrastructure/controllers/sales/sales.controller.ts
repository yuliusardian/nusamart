import { Controller, Get, Header, Inject, Query, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  ModulePermissionsEnum,
  UserRoleEnum,
} from '../../../domain/enums/module-permissions.enum.js';
import { ExportDailySalesUseCases } from '../../../use-cases/sales/export-daily-sales.use-cases.js';
import {
  AuthenticatedActor,
  GetDailySalesUseCases,
} from '../../../use-cases/sales/get-daily-sales.use-cases.js';
import { UsePaginationInterceptor } from '../../decorators/http/response/response.decorator.js';
import { RequireModulePermissions } from '../../decorators/rbac/module-permissions.decorator.js';
import { DailySalesQueryDto } from '../../dto/http/request/sales/daily-sales-query.dto.js';
import { UseCasesProxy } from '../../use-cases-proxy/use-cases-proxy.js';

@Controller('sales')
@ApiTags('Sales')
export class SalesController {
  constructor(
    @Inject(GetDailySalesUseCases.name)
    private readonly getDailySalesUseCases: UseCasesProxy<GetDailySalesUseCases>,
    @Inject(ExportDailySalesUseCases.name)
    private readonly exportDailySalesUseCases: UseCasesProxy<ExportDailySalesUseCases>,
  ) {}

  @Get('daily')
  @RequireModulePermissions(ModulePermissionsEnum.DAILY_SALES_READ)
  @UsePaginationInterceptor()
  @Header('Cache-Control', 'private, max-age=60, must-revalidate')
  async getDailySales(
    @Req() req: { user: Record<string, unknown> },
    @Query() query: DailySalesQueryDto,
  ) {
    return this.getDailySalesUseCases.getInstance().execute({
      actor: this.extractActor(req.user),
      from: query.from,
      to: query.to,
      storeId: query.storeId,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  @Get('daily/export')
  @RequireModulePermissions(ModulePermissionsEnum.DAILY_SALES_EXPORT)
  async exportDailySales(
    @Req() req: { user: Record<string, unknown> },
    @Query() query: DailySalesQueryDto,
    @Res() res: Response,
  ) {
    const format = query.format ?? 'standard';
    const csv = await this.exportDailySalesUseCases.getInstance().execute({
      actor: this.extractActor(req.user),
      from: query.from,
      to: query.to,
      storeId: query.storeId,
      format,
    });

    const filename =
      format === 'detailed' ? 'daily_sales_detailed.csv' : 'daily_sales.csv';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  private extractActor(user: Record<string, unknown>): AuthenticatedActor {
    return {
      sub: String(user['sub'] ?? ''),
      username: String(user['username'] ?? ''),
      role: user['role'] as UserRoleEnum,
      storeId: (user['storeId'] as string | null | undefined) ?? null,
    };
  }
}
