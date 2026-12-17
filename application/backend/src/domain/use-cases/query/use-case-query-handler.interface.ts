import { IQueryHandler } from '@nestjs/cqrs';
import { UseCaseQueryInterface } from './use-case-query.interface.js';

export type UseCaseQueryHandlerInterface = IQueryHandler<UseCaseQueryInterface>;
