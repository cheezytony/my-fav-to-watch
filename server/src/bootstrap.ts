import type { INestApplication } from '@nestjs/common';
import type { Logger } from 'pino';
import { createValidationPipe } from './common/validation/validation-pipe.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { AppLogger, ROOT_LOGGER } from './common/logging/app-logger.js';
import { requestLogging } from './common/logging/request-logging.middleware.js';
import { AppConfigService } from './config/app-config.service.js';

export const API_PREFIX = 'api/v1';

/** Everything main.ts and the API tests share: prefix, logging, validation, errors and CORS. */
export const configureApp = (app: INestApplication): void => {
  const config = app.get(AppConfigService);

  app.useLogger(app.get(AppLogger));
  app.use(requestLogging(app.get<Logger>(ROOT_LOGGER)));
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter(app.get(AppLogger), config));
  app.enableCors({
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['x-request-id', 'x-cache'],
  });
  app.enableShutdownHooks();
};
