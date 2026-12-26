import type { OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppLogger } from '../common/logging/app-logger.js';
import type { CacheStore } from './cache-store.js';

/** How long one cache call may wait, connecting included, before the request goes on without the cache. */
export const REDIS_COMMAND_TIMEOUT_MS = 2_000;
const REDIS_CONNECT_TIMEOUT_MS = 5_000;

export class RedisCacheStore implements CacheStore, OnModuleDestroy {
  readonly kind = 'redis' as const;

  private readonly client: Redis;

  private reachable = true;

  constructor(
    url: string,
    logger: AppLogger,
    private readonly commandTimeoutMs = REDIS_COMMAND_TIMEOUT_MS,
  ) {
    // A serverless instance starts cold, so its first commands arrive before the connection (and TLS) is ready.
    // They wait in the offline queue for it, bounded by commandTimeoutMs, instead of failing at once.
    this.client = new Redis(url, { maxRetriesPerRequest: 1, connectTimeout: REDIS_CONNECT_TIMEOUT_MS });
    // ioredis repeats its error on every reconnect attempt: log once when Redis goes away and once when it is back.
    this.client.on('error', (error: Error) => {
      if (this.reachable) {
        this.reachable = false;
        logger.warn({ msg: 'Redis unreachable, serving without cache', err: error.message }, RedisCacheStore.name);
      }
    });
    this.client.on('ready', () => {
      if (!this.reachable) {
        this.reachable = true;
        logger.log('Redis reachable again', RedisCacheStore.name);
      }
    });
  }

  async get(key: string): Promise<string | null> {
    return this.withTimeout(this.client.get(key));
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.withTimeout(this.client.set(key, value, 'EX', ttlSeconds));
  }

  async take(key: string): Promise<string | null> {
    return this.withTimeout(this.client.getdel(key));
  }

  async ping(): Promise<boolean> {
    try {
      return (await this.withTimeout(this.client.ping())) === 'PONG';
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.client.disconnect();
  }

  private async withTimeout<T>(command: Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error(`redis did not answer within ${this.commandTimeoutMs}ms`)),
        this.commandTimeoutMs,
      );
    });

    // A command that fails after the time limit has already been given up on.
    command.catch(() => undefined);

    try {
      return await Promise.race([command, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}
