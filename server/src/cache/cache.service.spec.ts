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
  take: () => Promise.reject(new Error('connection refused')),
  ping: () => Promise.resolve(false),
};

describe('CacheService', () => {
  it('shares one load between identical lookups that arrive together', async () => {
    const cache = new CacheService(new MemoryCacheStore(), quietLogger());
    let loads = 0;
    let finish: (value: string[]) => void = () => undefined;

    const load = (): Promise<string[]> => {
      loads += 1;

      return new Promise((resolve) => {
        finish = resolve;
      });
    };

    const first = cache.lookup('burst', 60, load);
    const second = cache.lookup('burst', 60, load);

    await new Promise((resolve) => setTimeout(resolve, 0));
    finish(['x']);

    expect(await first).toEqual({ value: ['x'], hit: false });
    expect(await second).toEqual({ value: ['x'], hit: true });
    expect(loads).toBe(1);
    expect(await cache.lookup('burst', 60, load)).toEqual({ value: ['x'], hit: true });
  });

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

  it('gives a taken value once', async () => {
    const cache = new CacheService(new MemoryCacheStore(), quietLogger());

    await cache.set('once', { a: 1 }, 60);

    expect(await cache.take('once')).toEqual({ a: 1 });
    expect(await cache.take('once')).toBeUndefined();
  });

  it('fails a take when the store is down, since nothing can stand in for it', async () => {
    const cache = new CacheService(brokenStore, quietLogger());

    await expect(cache.take('k')).rejects.toThrow('connection refused');
  });
});
