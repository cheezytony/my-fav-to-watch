import { Inject, Injectable } from '@nestjs/common';
import { AppLogger } from '../common/logging/app-logger.js';
import { CACHE_STORE, type CacheStore, type CacheStoreKind } from './cache-store.js';

/**
 * Read-through cache over Redis. A cache that fails never fails the request: the value is
 * fetched from the source and the failure is logged.
 */
@Injectable()
export class CacheService {
  constructor(
    @Inject(CACHE_STORE) private readonly store: CacheStore,
    private readonly logger: AppLogger,
  ) {}

  async getOrSet<T>(key: string, ttlSeconds: number | ((value: T) => number), load: () => Promise<T>): Promise<T> {
    const cached = await this.read<T>(key);

    if (cached !== undefined) {
      return cached;
    }

    const value = await load();

    await this.write(key, value, typeof ttlSeconds === 'function' ? ttlSeconds(value) : ttlSeconds);

    return value;
  }

  /** A cached value, or undefined when it is missing or the cache is down. */
  get<T>(key: string): Promise<T | undefined> {
    return this.read<T>(key);
  }

  /** Writes a value; a cache that is down only logs. */
  set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    return this.write(key, value, ttlSeconds);
  }

  /** Which store serves the cache: Redis, or memory when no REDIS_URL is set. */
  get storeKind(): CacheStoreKind {
    return this.store.kind;
  }

  isHealthy(): Promise<boolean> {
    return this.store.ping();
  }

  private async read<T>(key: string): Promise<T | undefined> {
    try {
      const raw = await this.store.get(key);

      return raw === null ? undefined : (JSON.parse(raw) as T);
    } catch (error) {
      this.logger.warn({ msg: 'Cache read failed', key, err: (error as Error).message }, CacheService.name);

      return undefined;
    }
  }

  private async write(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    try {
      await this.store.set(key, JSON.stringify(value), ttlSeconds);
    } catch (error) {
      this.logger.warn({ msg: 'Cache write failed', key, err: (error as Error).message }, CacheService.name);
    }
  }
}
