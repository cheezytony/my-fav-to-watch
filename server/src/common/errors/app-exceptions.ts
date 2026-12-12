import { HttpException, HttpStatus } from '@nestjs/common';

/** A known error with a stable code the app can branch on. */
export class AppException extends HttpException {
  constructor(
    readonly code: string,
    message: string,
    status: HttpStatus,
    readonly details?: unknown,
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
