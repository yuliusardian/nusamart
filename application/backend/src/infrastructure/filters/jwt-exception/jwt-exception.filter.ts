import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { JsonWebTokenError } from '@nestjs/jwt';
import { Response } from 'express';

@Catch(JsonWebTokenError)
export class JwtExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('JwtExceptionFilter');

  catch(exception: JsonWebTokenError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = HttpStatus.UNAUTHORIZED;
    const message = exception.message || 'Unauthorized';

    this.logger.error(`JWT Error: ${message}`);

    return response.status(status).json({
      status: {
        code: status,
        message: message,
      },
      data: null,
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
  }
}
