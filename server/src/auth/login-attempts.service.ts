import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { CacheService } from '../cache/cache.service.js';
import { TooManyAttemptsException } from '../common/errors/app-exceptions.js';

export const LOGIN_LIMIT = { attempts: 8, windowSeconds: 15 * 60 } as const;

/** auth:login-failures:<hash of email>. The email itself never goes into a key. */
const keyFor = (email: string): string =>
  `auth:login-failures:${createHash('sha256').update(email).digest('hex').slice(0, 24)}`;

/**
 * Slows down password guessing: after 8 wrong passwords for one email, sign-in for it pauses for
 * 15 minutes. Counted in Redis (or memory without it); close enough for this, not exact under races.
 */
@Injectable()
export class LoginAttemptsService {
  constructor(private readonly cache: CacheService) {}

  async assertAllowed(email: string): Promise<void> {
    const failures = (await this.cache.get<number>(keyFor(email))) ?? 0;

    if (failures >= LOGIN_LIMIT.attempts) {
      throw new TooManyAttemptsException('Too many wrong passwords. Wait 15 minutes, then try again.');
    }
  }

  async recordFailure(email: string): Promise<void> {
    const failures = (await this.cache.get<number>(keyFor(email))) ?? 0;

    await this.cache.set(keyFor(email), failures + 1, LOGIN_LIMIT.windowSeconds);
  }

  async clear(email: string): Promise<void> {
    await this.cache.set(keyFor(email), 0, 1);
  }
}
