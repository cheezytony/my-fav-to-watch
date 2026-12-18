import { Global, Module } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service.js';
import { AppLogger, ROOT_LOGGER } from './app-logger.js';
import { createRootLogger } from './logger.js';

@Global()
@Module({
  providers: [
    {
      provide: ROOT_LOGGER,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) =>
        createRootLogger(config.get('LOG_LEVEL'), config.get('NODE_ENV') === 'development' && !process.env.VERCEL),
    },
    AppLogger,
  ],
  exports: [ROOT_LOGGER, AppLogger],
})
export class LoggingModule {}
