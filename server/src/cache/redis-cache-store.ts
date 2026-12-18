import type { OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppLogger } from '../common/logging/app-logger.js';
import type { CacheStore } from './cache-store.js';

export class RedisCacheStore implements CacheStore, OnModuleDestroy {
  readonly kind = 'redis' as const;

  private readonly client: Redis;

  private reachable = true;

  constructor(url: string, logger: AppLogger) {
    // Fail a command quickly when Redis is down, so a request falls back to the source instead of hanging.
    this.client = new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false });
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
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.client.set(key, value, 'EX', ttlSeconds);
  }

  async ping(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.client.disconnect();
  }
}
