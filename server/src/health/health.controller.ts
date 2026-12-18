import { Controller, Get } from '@nestjs/common';
import type { CacheStoreKind } from '../cache/cache-store.js';
import { CacheService } from '../cache/cache.service.js';
import { type Envelope, ok } from '../common/envelope.js';

type Health = { status: 'ok'; cache: 'up' | 'down'; cacheStore: CacheStoreKind };

@Controller('health')
export class HealthController {
  constructor(private readonly cache: CacheService) {}

  /** Always 200 while the process serves requests; Redis being down only slows searches. */
  @Get()
  async check(): Promise<Envelope<Health, null>> {
    const up = await this.cache.isHealthy();

    return ok({ status: 'ok', cache: up ? 'up' : 'down', cacheStore: this.cache.storeKind }, null);
  }
}
