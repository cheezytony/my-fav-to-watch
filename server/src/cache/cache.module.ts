import { Global, Module } from '@nestjs/common';
import { CACHE_STORE } from './cache-store.js';
import { CacheService } from './cache.service.js';
import { RedisCacheStore } from './redis-cache-store.js';

@Global()
@Module({
  providers: [{ provide: CACHE_STORE, useClass: RedisCacheStore }, CacheService],
  exports: [CacheService],
})
export class CacheModule {}
