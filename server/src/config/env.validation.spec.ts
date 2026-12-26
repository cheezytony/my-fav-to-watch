import { validateEnv } from './env.validation.js';

const VALID = {
  TMDB_READ_ACCESS_TOKEN: 'x'.repeat(40),
  MUSICBRAINZ_USER_AGENT: 'MyFavToWatch/0.1 ( you@example.com )',
  REDIS_URL: 'redis://localhost:6379',
};

describe('validateEnv', () => {
  it('fills in defaults', () => {
    expect(validateEnv(VALID)).toEqual(
      expect.objectContaining({
        NODE_ENV: 'development',
        PORT: 3001,
        TMDB_BASE_URL: 'https://api.themoviedb.org/3',
        UPSTREAM_TIMEOUT_MS: 8000,
      }),
    );
  });

  it('stops on a missing token and names every problem', () => {
    expect(() => validateEnv({ ...VALID, TMDB_READ_ACCESS_TOKEN: '', REDIS_URL: 'http://nope' })).toThrow(
      /Invalid environment: .*TMDB_READ_ACCESS_TOKEN.*REDIS_URL/,
    );
  });

  it('wants a MusicBrainz user agent with a contact', () => {
    expect(() => validateEnv({ ...VALID, MUSICBRAINZ_USER_AGENT: 'curl' })).toThrow(/AppName\/1.0/);
  });

  it('treats Redis as optional and accepts a TLS URL', () => {
    expect(validateEnv({ ...VALID, REDIS_URL: '' }).REDIS_URL).toBeUndefined();
    expect(validateEnv({ ...VALID, REDIS_URL: 'rediss://default:pw@eu1.upstash.io:6379' }).REDIS_URL).toBe(
      'rediss://default:pw@eu1.upstash.io:6379',
    );
  });

  it('leaves the database out by default and wants a signing secret with it', () => {
    expect(validateEnv(VALID).DATABASE_URL).toBeUndefined();
    expect(() => validateEnv({ ...VALID, DATABASE_URL: 'postgres://u:p@db.example.com/app' })).toThrow(
      /JWT_ACCESS_SECRET is required/,
    );
    expect(() =>
      validateEnv({ ...VALID, DATABASE_URL: 'postgres://u:p@db.example.com/app', JWT_ACCESS_SECRET: 'short' }),
    ).toThrow(/JWT_ACCESS_SECRET/);

    const env = validateEnv({
      ...VALID,
      DATABASE_URL: 'postgresql://u:p@db.example.com/app?sslmode=require',
      JWT_ACCESS_SECRET: 's'.repeat(40),
    });

    expect(env).toEqual(
      expect.objectContaining({
        DATABASE_SSL: 'auto',
        DATABASE_POOL_MAX: 3,
        JWT_ACCESS_TTL_SECONDS: 900,
        REFRESH_TOKEN_TTL_DAYS: 30,
      }),
    );
  });
});
