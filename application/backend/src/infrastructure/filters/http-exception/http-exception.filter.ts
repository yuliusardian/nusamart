import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

interface HttpExceptionResponse {
  message: string[];
  error: string;
  statusCode: number;
}

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpExceptionFilter');

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response: Response = ctx.getResponse<Response>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    console.log(exception);

    const message =
      typeof exceptionResponse === 'object' && exceptionResponse !== null
        ? (exceptionResponse as HttpExceptionResponse)?.message ||
          exception?.message
        : exceptionResponse || exception.message;

    const finalMessage = Array.isArray(message)
      ? (exceptionResponse as HttpExceptionResponse)?.error
      : message;

    return response.status(status).json({
      status: {
        code: status,
        message: finalMessage,
      },
      data: Array.isArray(message) ? message : null,
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
  }
}
