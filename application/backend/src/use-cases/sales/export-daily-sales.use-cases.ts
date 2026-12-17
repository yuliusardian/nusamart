import type { DailySalesRepositoryInterface } from '../../domain/repositories/daily-sales/daily-sales.repository.interface.js';
import type { RevenueCalculatorServiceInterface } from '../../domain/services/revenue-calculator.service.interface.js';
import type { UseCasesInterface } from '../../domain/use-cases/use-cases.interface.js';
import {
  AuthenticatedActor,
  normalizeDateRange,
  resolveAuthorizedStoreScope,
} from './get-daily-sales.use-cases.js';

export type DailySalesExportFormat = 'standard' | 'detailed';

export interface ExportDailySalesInput {
  actor: AuthenticatedActor;
  from?: string;
  to?: string;
  storeId?: string;
  format?: DailySalesExportFormat;
}

export class ExportDailySalesUseCases implements UseCasesInterface {
  constructor(
    private readonly dailySalesRepository: DailySalesRepositoryInterface,
    private readonly revenueCalculator: RevenueCalculatorServiceInterface,
  ) {}

  async execute(input: ExportDailySalesInput): Promise<string> {
    const storeId = resolveAuthorizedStoreScope(input.actor, input.storeId);
    const { from, to } = normalizeDateRange(input.from, input.to);

    const rows = await this.dailySalesRepository.findForExport({
      from,
      to,
      storeId,
    });

    if (input.format === 'detailed') {
      return this.revenueCalculator.formatDetailedDailySalesCsv(rows);
    }

    return this.revenueCalculator.formatDailySalesCsv(rows);
  }
}
