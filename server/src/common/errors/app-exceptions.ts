import { HttpException, HttpStatus } from '@nestjs/common';

export type FieldErrors = Record<string, string>;

/**
 * A known error with a stable code the app can branch on. Field errors are always sent, so forms
 * can mark the field; other details only outside production.
 */
export class AppException extends HttpException {
  constructor(
    readonly code: string,
    message: string,
    status: HttpStatus,
    readonly details?: unknown,
    readonly exposeDetails = false,
  ) {
    super({ code, message, details }, status);
  }
}

export class UpstreamUnavailableException extends AppException {
  constructor(sources: string[]) {
    super(
      'UPSTREAM_UNAVAILABLE',
      'The catalog sources are not answering right now. Try again shortly.',
      HttpStatus.BAD_GATEWAY,
      {
        sources,
      },
    );
  }
}

export class ValidationFailedException extends AppException {
  constructor(fields: FieldErrors, message = 'Please check the highlighted fields.') {
    super('VALIDATION_FAILED', message, HttpStatus.BAD_REQUEST, fields, true);
  }
}

export class UnauthorizedException extends AppException {
  constructor(message = 'Please sign in again.', code = 'UNAUTHORIZED') {
    super(code, message, HttpStatus.UNAUTHORIZED);
  }
}

export class ForbiddenException extends AppException {
  constructor(message: string) {
    super('FORBIDDEN', message, HttpStatus.FORBIDDEN);
  }
}

export class NotFoundException extends AppException {
  /** what: "That playlist", "That title". */
  constructor(what: string, code = 'NOT_FOUND', message = `${what} was not found.`) {
    super(code, message, HttpStatus.NOT_FOUND);
  }
}

export class ConflictException extends AppException {
  constructor(code: string, message: string, fields?: FieldErrors) {
    super(code, message, HttpStatus.CONFLICT, fields, Boolean(fields));
  }
}

export class TooManyAttemptsException extends AppException {
  constructor(message: string) {
    super('TOO_MANY_ATTEMPTS', message, HttpStatus.TOO_MANY_REQUESTS);
  }
}

/** When accounts are asked for but this deployment has no database yet. */
export class AccountsUnavailableException extends AppException {
  constructor() {
    super(
      'ACCOUNTS_UNAVAILABLE',
      'Accounts are not set up on this server yet. Try again later.',
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  }
}
