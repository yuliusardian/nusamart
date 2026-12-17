import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { QueryFailedError, EntityPropertyNotFoundError } from 'typeorm';
import { Response } from 'express';

interface ExtendedQueryFailedError extends QueryFailedError {
  code?: string;
  detail?: string;
  constraint?: string;
  number?: number; // SQL Server specific error number
}

@Catch(QueryFailedError, EntityPropertyNotFoundError)
export class TypeOrmExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('TypeormExceptionFilter');

  catch(
    exception: QueryFailedError | EntityPropertyNotFoundError,
    host: ArgumentsHost,
  ) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Database Query Failed';

    if (exception instanceof EntityPropertyNotFoundError) {
      status = HttpStatus.BAD_REQUEST;
      message = exception.message;
    } else if (exception instanceof QueryFailedError) {
      const error = exception as ExtendedQueryFailedError;
      // PostgreSQL duplicate is 23505, SQL Server duplicate is 2627 or 2601
      if (
        error.code === '23505' ||
        error.number === 2627 ||
        error.number === 2601
      ) {
        status = HttpStatus.CONFLICT;
        message = `Duplicate Entry: ${error.detail || 'The record already exists.'}`;
      } else if (error.code === '42703') {
        status = HttpStatus.BAD_REQUEST;
        message = `Invalid Column: ${error.message}`;
      } else if (error.code === '22001') {
        status = HttpStatus.BAD_REQUEST;
        message = `Value too long for column: ${error.detail || error.message}`;
      } else if (
        error.code === '23503' ||
        error.number === 547 ||
        error.message.includes('conflicted with the REFERENCE constraint') ||
        error.message.includes('conflicted with the FOREIGN KEY constraint')
      ) {
        // PostgreSQL (23503) or SQL Server (547) Foreign Key Constraint Violation
        if (
          error.message.includes('DELETE') ||
          error.detail?.includes('still referenced')
        ) {
          status = HttpStatus.CONFLICT;
          message =
            'Cannot delete this record because it is currently in use or referenced by other records.';
        } else {
          status = HttpStatus.BAD_REQUEST;
          message =
            'A referenced record (Foreign Key) does not exist or is invalid.';
        }
      } else {
        message = `Database Error: ${error.detail || error.message}`;
      }
    }

    this.logger.error(`${message}`);
    console.log(exception);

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
