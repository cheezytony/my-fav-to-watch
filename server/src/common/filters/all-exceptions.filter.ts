import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { AppConfigService } from '../../config/app-config.service.js';
import { type ApiErrorBody, fail } from '../envelope.js';
import { AppException } from '../errors/app-exceptions.js';
import { AppLogger } from '../logging/app-logger.js';

const CODE_BY_STATUS: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.METHOD_NOT_ALLOWED]: 'METHOD_NOT_ALLOWED',
  [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
};

/** Turns every error into the { data, meta, error } envelope. Unknown errors are logged and hidden. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    private readonly logger: AppLogger,
    private readonly config: AppConfigService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, body } = this.describe(exception);

    response.status(status).json(fail(body));
  }

  private describe(exception: unknown): { status: number; body: ApiErrorBody } {
    const showDetails = !this.config.isProduction;

    if (exception instanceof AppException) {
      return {
        status: exception.getStatus(),
        body: {
          code: exception.code,
          message: exception.message,
          ...((showDetails || exception.exposeDetails) && exception.details ? { details: exception.details } : {}),
        },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      const messages =
        typeof raw === 'object' && raw !== null && 'message' in raw ? (raw as { message: unknown }).message : undefined;
      const isValidation = status === HttpStatus.BAD_REQUEST && Array.isArray(messages);

      return {
        status,
        body: {
          code: isValidation ? 'VALIDATION_FAILED' : (CODE_BY_STATUS[status] ?? 'HTTP_ERROR'),
          message: isValidation ? 'Some of the request’s values are not valid.' : exception.message,
          ...(isValidation ? { details: messages } : {}),
        },
      };
    }

    const error = exception instanceof Error ? exception : new Error(String(exception));

    this.logger.error(
      { msg: 'Unhandled error', err: { message: error.message, stack: error.stack } },
      AllExceptionsFilter.name,
    );

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong on our side.',
        ...(showDetails ? { details: error.message } : {}),
      },
    };
  }
}
