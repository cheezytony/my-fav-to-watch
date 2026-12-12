import { Inject, Injectable, type LoggerService } from '@nestjs/common';
import type { Logger } from 'pino';

export const ROOT_LOGGER = Symbol('ROOT_LOGGER');

/** Nest's logger interface over pino, so framework and app lines share one JSON format. */
@Injectable()
export class AppLogger implements LoggerService {
  constructor(@Inject(ROOT_LOGGER) private readonly root: Logger) {}

  log(message: unknown, context?: string): void {
    this.write('info', message, context);
  }

  error(message: unknown, stackOrContext?: string, context?: string): void {
    const stack = context ? stackOrContext : undefined;

    this.write('error', message, context ?? stackOrContext, stack ? { stack } : undefined);
  }

  warn(message: unknown, context?: string): void {
    this.write('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.write('debug', message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.write('trace', message, context);
  }

  fatal(message: unknown, context?: string): void {
    this.write('fatal', message, context);
  }

  private write(
    level: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace',
    message: unknown,
    context?: string,
    extra?: object,
  ): void {
    const fields = { ...(context ? { context } : {}), ...extra };

    if (typeof message === 'object' && message !== null) {
      this.root[level]({ ...fields, ...(message as object) });

      return;
    }

    this.root[level](fields, String(message));
  }
}
