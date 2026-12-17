import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { ModelInterface } from '../../../../domain/model/model.interface.js';
import { Response } from 'express';
import { ResponseDtoInterface } from '../../../../domain/dto/http/response/response.dto.interface.js';

@Injectable()
export class ResponseObjectInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const response = ctx.getResponse<Response>();

    const statusCode = response?.statusCode;
    const statusMessage = response?.statusMessage || 'OK';

    return next.handle().pipe(
      map((res: ModelInterface) => {
        return {
          status: {
            code: statusCode,
            message: statusMessage,
          },
          data: res,
          meta: {
            timestamp: new Date().toISOString(),
          },
        } as ResponseDtoInterface;
      }),
    );
  }
}
