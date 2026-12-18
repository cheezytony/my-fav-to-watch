import Joi from 'joi';

export type Env = {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  LOG_LEVEL: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';
  TMDB_READ_ACCESS_TOKEN: string;
  TMDB_BASE_URL: string;
  TMDB_IMAGE_BASE_URL: string;
  MUSICBRAINZ_USER_AGENT: string;
  MUSICBRAINZ_BASE_URL: string;
  COVER_ART_BASE_URL: string;
  ITUNES_BASE_URL: string;
  REDIS_URL?: string;
  CORS_ORIGINS: string;
  UPSTREAM_TIMEOUT_MS: number;
};

export const ENV_SCHEMA = Joi.object<Env, true>({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(3001),
  LOG_LEVEL: Joi.string().valid('fatal', 'error', 'warn', 'info', 'debug', 'trace').default('info'),
  TMDB_READ_ACCESS_TOKEN: Joi.string().min(20).required(),
  TMDB_BASE_URL: Joi.string()
    .uri({ scheme: ['https', 'http'] })
    .default('https://api.themoviedb.org/3'),
  TMDB_IMAGE_BASE_URL: Joi.string()
    .uri({ scheme: ['https'] })
    .default('https://image.tmdb.org/t/p/w342'),
  MUSICBRAINZ_USER_AGENT: Joi.string()
    .pattern(/^\S+\/\S+ \(.+\)$/)
    .required()
    .messages({ 'string.pattern.base': 'MUSICBRAINZ_USER_AGENT must look like "AppName/1.0 ( contact )"' }),
  MUSICBRAINZ_BASE_URL: Joi.string()
    .uri({ scheme: ['https', 'http'] })
    .default('https://musicbrainz.org/ws/2'),
  COVER_ART_BASE_URL: Joi.string()
    .uri({ scheme: ['https'] })
    .default('https://coverartarchive.org'),
  // Albums and tracks come from here when MusicBrainz is down. No key needed.
  ITUNES_BASE_URL: Joi.string()
    .uri({ scheme: ['https', 'http'] })
    .default('https://itunes.apple.com'),
  // Optional: without it each instance caches in memory. Hosted Redis such as Upstash uses rediss://.
  REDIS_URL: Joi.string()
    .uri({ scheme: ['redis', 'rediss'] })
    .empty('')
    .optional(),
  CORS_ORIGINS: Joi.string().default('*'),
  UPSTREAM_TIMEOUT_MS: Joi.number().integer().min(500).max(30_000).default(8_000),
});

/** Validates the environment once at boot and stops the process on the first bad value. */
export const validateEnv = (raw: Record<string, unknown>): Env => {
  const { value, error } = ENV_SCHEMA.validate(raw, { abortEarly: false, allowUnknown: true, convert: true });

  if (error) {
    throw new Error(`Invalid environment: ${error.details.map((detail) => detail.message).join('; ')}`);
  }

  return value;
};
