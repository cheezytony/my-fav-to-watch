import { pino, type Logger } from 'pino';
import { currentRequestId } from './request-context.js';

/** Fields that must never reach the logs, wherever they turn up. */
export const REDACTED_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'headers.authorization',
  'authorization',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.password',
  '*.passwordHash',
];

export const createRootLogger = (level: string, pretty: boolean): Logger =>
  pino({
    level,
    redact: { paths: REDACTED_PATHS, censor: '[redacted]' },
    // Every line written inside a request carries its correlation id.
    mixin: () => {
      const requestId = currentRequestId();

      return requestId ? { requestId } : {};
    },
    ...(pretty ? { transport: { target: 'pino-pretty', options: { singleLine: true } } } : {}),
  });
