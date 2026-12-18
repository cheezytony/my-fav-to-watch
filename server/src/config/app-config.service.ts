import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './env.validation.js';

/** Typed access to the validated environment, so callers never read process.env directly. */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get<K extends keyof Env>(key: K): Env[K] {
    return this.config.get(key, { infer: true });
  }

  get isProduction(): boolean {
    return this.get('NODE_ENV') === 'production';
  }

  /** True when Postgres is set up, so accounts and libraries are served. */
  get hasDatabase(): boolean {
    return Boolean(this.get('DATABASE_URL'));
  }

  get corsOrigins(): string[] | '*' {
    const raw = this.get('CORS_ORIGINS').trim();

    return raw === '*'
      ? '*'
      : raw
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean);
  }
}
