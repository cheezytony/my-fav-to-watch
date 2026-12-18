import { jest } from '@jest/globals';
import type { Logger } from 'pino';
import { AppLogger } from '../common/logging/app-logger.js';
import { type CacheStore, MemoryCacheStore } from './cache-store.js';
import { CacheService } from './cache.service.js';

const quietLogger = (): AppLogger => {
  const noop = (): void => undefined;

  return new AppLogger({
    info: noop,
    warn: noop,
    error: noop,
    debug: noop,
    trace: noop,
    fatal: noop,
  } as unknown as Logger);
};

const brokenStore: CacheStore = {
  kind: 'redis',
  get: () => Promise.reject(new Error('connection refused')),
  set: () => Promise.reject(new Error('connection refused')),
  ping: () => Promise.resolve(false),
};

describe('CacheService', () => {
  it('loads once, then serves from the store', async () => {
    const cache = new CacheService(new MemoryCacheStore(), quietLogger());
    let loads = 0;

    const load = async (): Promise<string[]> => {
      loads += 1;

      return ['a'];
    };

    expect(await cache.getOrSet('k', 60, load)).toEqual(['a']);
    expect(await cache.getOrSet('k', 60, load)).toEqual(['a']);
    expect(loads).toBe(1);
  });

  it('picks the lifetime from the value', async () => {
    const store = new MemoryCacheStore();
    const set = jest.spyOn(store, 'set');
    const cache = new CacheService(store, quietLogger());

    await cache.getOrSet(
      'empty',
      (value: string[]) => (value.length ? 100 : 5),
      async () => [],
    );

    expect(set).toHaveBeenCalledWith('empty', '[]', 5);
  });

  it('still answers when the store is down', async () => {
    const cache = new CacheService(brokenStore, quietLogger());

    expect(await cache.getOrSet('k', 60, async () => 42)).toBe(42);
    expect(await cache.isHealthy()).toBe(false);
  });
});
