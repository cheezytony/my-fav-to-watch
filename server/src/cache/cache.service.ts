import { Inject, Injectable } from '@nestjs/common';
import { AppLogger } from '../common/logging/app-logger.js';
import { CACHE_STORE, type CacheStore, type CacheStoreKind } from './cache-store.js';

/**
 * Read-through cache over Redis. A cache that fails never fails the request: the value is
 * fetched from the source and the failure is logged.
 */
@Injectable()
export class CacheService {
  /** Loads under way on this instance, by key. */
  private readonly inFlight = new Map<string, Promise<unknown>>();

  constructor(
    @Inject(CACHE_STORE) private readonly store: CacheStore,
    private readonly logger: AppLogger,
  ) {}

  async getOrSet<T>(key: string, ttlSeconds: number | ((value: T) => number), load: () => Promise<T>): Promise<T> {
    return (await this.lookup(key, ttlSeconds, load)).value;
  }

  /**
   * Like getOrSet, and says whether the value came from the cache. Identical lookups that arrive
   * while one is loading share that load, so a burst of the same search makes one upstream call.
   */
  async lookup<T>(
    key: string,
    ttlSeconds: number | ((value: T) => number),
    load: () => Promise<T>,
  ): Promise<{ value: T; hit: boolean }> {
    const cached = await this.read<T>(key);

    if (cached !== undefined) {
      return { value: cached, hit: true };
    }

    const running = this.inFlight.get(key) as Promise<T> | undefined;

    if (running) {
      return { value: await running, hit: true };
    }

    const loading = (async (): Promise<T> => {
      const value = await load();

      await this.write(key, value, typeof ttlSeconds === 'function' ? ttlSeconds(value) : ttlSeconds);

      return value;
    })();

    this.inFlight.set(key, loading);

    try {
      return { value: await loading, hit: false };
    } finally {
      this.inFlight.delete(key);
    }
  }

  /** A cached value, or undefined when it is missing or the cache is down. */
  get<T>(key: string): Promise<T | undefined> {
    return this.read<T>(key);
  }

  /** Writes a value; a cache that is down only logs. */
  set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    return this.write(key, value, ttlSeconds);
  }

  /**
   * Reads a value and deletes it in one step, for things that work once, such as a sign-in challenge.
   * Unlike the rest of the cache, a store that is down fails the call: the caller can't go on without it.
   */
  async take<T>(key: string): Promise<T | undefined> {
    const raw = await this.store.take(key);

    return raw === null ? undefined : (JSON.parse(raw) as T);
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
