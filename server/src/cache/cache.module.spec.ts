import type { AppLogger } from '../common/logging/app-logger.js';
import type { AppConfigService } from '../config/app-config.service.js';
import { MemoryCacheStore } from './cache-store.js';
import { createCacheStore } from './cache.module.js';
import { RedisCacheStore } from './redis-cache-store.js';

const logger = { warn: () => undefined, log: () => undefined } as unknown as AppLogger;
const configWith = (url?: string): AppConfigService => ({ get: () => url }) as unknown as AppConfigService;

describe('createCacheStore', () => {
  it('caches in memory when REDIS_URL is not set', () => {
    expect(createCacheStore(configWith(undefined), logger)).toBeInstanceOf(MemoryCacheStore);
  });

  it('uses Redis when REDIS_URL is set', async () => {
    const store = createCacheStore(configWith('redis://127.0.0.1:6399'), logger);

    expect(store).toBeInstanceOf(RedisCacheStore);

    await (store as RedisCacheStore).onModuleDestroy();
  });
});
