import { Controller, Get, Headers } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { type Envelope, ok } from '../common/envelope.js';
import { NotFoundException, UnauthorizedException } from '../common/errors/app-exceptions.js';
import { AppConfigService } from '../config/app-config.service.js';
import { PromptsService, type SweepResult } from './prompts.service.js';

const sameSecret = (given: string, expected: string): boolean => {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];

  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * For a timer: asks everyone whose watch just ended, and flags day-old ones missed. Vercel Cron
 * sends "Authorization: Bearer <CRON_SECRET>" by itself; any other timer sends the same header.
 */
@Controller('schedule')
export class SweepController {
  constructor(
    private readonly prompts: PromptsService,
    private readonly config: AppConfigService,
  ) {}

  @Get('sweep')
  async sweep(@Headers('authorization') authorization: string | undefined): Promise<Envelope<SweepResult, null>> {
    const secret = this.config.get('CRON_SECRET');

    if (!secret) {
      throw new NotFoundException('That route');
    }

    const given = /^Bearer\s+(\S+)$/i.exec(authorization ?? '')?.[1] ?? '';

    if (!sameSecret(given, secret)) {
      throw new UnauthorizedException('That sweep key is not right.');
    }

    return ok(await this.prompts.sweep(), null);
  }
}
