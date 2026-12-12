import { Module } from '@nestjs/common';
import { CacheModule } from './cache/cache.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { LoggingModule } from './common/logging/logging.module.js';
import { AppConfigModule } from './config/config.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [AppConfigModule, LoggingModule, CacheModule, CatalogModule],
  controllers: [HealthController],
})
export class AppModule {}
