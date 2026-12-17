import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { PaginationModelInterface } from '../../../../domain/model/pagination.model.interface.js';
import { Response } from 'express';
import { ResponseDtoInterface } from '../../../../domain/dto/http/response/response.dto.interface.js';

@Injectable()
export class ResponsePaginationInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const response = ctx.getResponse<Response>();

    const statusCode = response?.statusCode;
    const statusMessage = response?.statusMessage || 'OK';

    return next.handle().pipe(
      map((res: PaginationModelInterface | any) => {
        const hasDataProp =
          res !== null &&
          typeof res === 'object' &&
          'data' in res &&
          !Array.isArray(res);
        const hasMetaProp =
          res !== null &&
          typeof res === 'object' &&
          'meta' in res &&
          !Array.isArray(res);

        return {
          status: {
            code: statusCode,
            message: statusMessage,
          },
          data: hasDataProp ? res.data : res,
          meta: hasMetaProp
            ? res.meta
            : {
                timestamp: new Date().toISOString(),
              },
        } as ResponseDtoInterface;
      }),
    );
  }
}
