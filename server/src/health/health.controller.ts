import { Controller, Get } from '@nestjs/common';
import { CacheService } from '../cache/cache.service.js';
import { type Envelope, ok } from '../common/envelope.js';

@Controller('health')
export class HealthController {
  constructor(private readonly cache: CacheService) {}

  /** Always 200 while the process serves requests; Redis being down only slows searches. */
  @Get()
  async check(): Promise<Envelope<{ status: 'ok'; cache: 'up' | 'down' }, null>> {
    return ok({ status: 'ok', cache: (await this.cache.isHealthy()) ? 'up' : 'down' }, null);
  }
}
