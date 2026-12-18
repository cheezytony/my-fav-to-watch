import { Global, Module } from '@nestjs/common';
import { AppLogger } from '../common/logging/app-logger.js';
import { AppConfigService } from '../config/app-config.service.js';
import { CACHE_STORE, type CacheStore, MemoryCacheStore } from './cache-store.js';
import { CacheService } from './cache.service.js';
import { RedisCacheStore } from './redis-cache-store.js';

/** Redis when REDIS_URL is set (redis:// or rediss://), otherwise an in-memory cache per instance. */
export const createCacheStore = (config: AppConfigService, logger: AppLogger): CacheStore => {
  const url = config.get('REDIS_URL');

  if (!url) {
    logger.warn('REDIS_URL is not set, caching in memory', 'CacheModule');

    return new MemoryCacheStore();
  }

  return new RedisCacheStore(url, logger);
};

@Global()
@Module({
  providers: [
    { provide: CACHE_STORE, useFactory: createCacheStore, inject: [AppConfigService, AppLogger] },
    CacheService,
  ],
  exports: [CacheService],
})
export class CacheModule {}
