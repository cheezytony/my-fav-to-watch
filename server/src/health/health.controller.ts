import { Controller, Get, Optional } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { CacheStoreKind } from '../cache/cache-store.js';
import { CacheService } from '../cache/cache.service.js';
import { type Envelope, ok } from '../common/envelope.js';

type Health = {
  status: 'ok';
  cache: 'up' | 'down';
  cacheStore: CacheStoreKind;
  /** off: no DATABASE_URL, so accounts are not served. */
  database: 'up' | 'down' | 'off';
};

const DATABASE_CHECK_MS = 2000;

@Controller('health')
export class HealthController {
  constructor(
    private readonly cache: CacheService,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  /** Always 200 while the process serves requests; the fields say what is degraded. */
  @Get()
  async check(): Promise<Envelope<Health, null>> {
    const [up, database] = await Promise.all([this.cache.isHealthy(), this.databaseState()]);

    return ok({ status: 'ok', cache: up ? 'up' : 'down', cacheStore: this.cache.storeKind, database }, null);
  }

  private async databaseState(): Promise<Health['database']> {
    if (!this.dataSource) {
      return 'off';
    }

    let timer: NodeJS.Timeout | undefined;

    try {
      await Promise.race([
        this.dataSource.query('SELECT 1'),
        new Promise((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), DATABASE_CHECK_MS);
        }),
      ]);

      return 'up';
    } catch {
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }
}
