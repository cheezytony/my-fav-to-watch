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
  DEEZER_BASE_URL: string;
  SPOTIFY_CLIENT_ID?: string;
  SPOTIFY_CLIENT_SECRET?: string;
  SPOTIFY_API_BASE_URL: string;
  SPOTIFY_TOKEN_URL: string;
  REDIS_URL?: string;
  CORS_ORIGINS: string;
  UPSTREAM_TIMEOUT_MS: number;
  DATABASE_URL?: string;
  DATABASE_SSL: 'auto' | 'require' | 'off';
  DATABASE_POOL_MAX: number;
  JWT_ACCESS_SECRET?: string;
  JWT_ACCESS_TTL_SECONDS: number;
  REFRESH_TOKEN_TTL_DAYS: number;
  WEBAUTHN_RP_ID?: string;
  WEBAUTHN_RP_NAME: string;
  WEBAUTHN_ORIGINS?: string;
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
  // Finds an album or track's Deezer page. No key needed.
  DEEZER_BASE_URL: Joi.string()
    .uri({ scheme: ['https', 'http'] })
    .default('https://api.deezer.com'),
  // Optional: a Spotify app's client id and secret (developer.spotify.com). With them, music opens the
  // exact Spotify album or track; without them, a Spotify search for it.
  SPOTIFY_CLIENT_ID: Joi.string().empty('').optional(),
  SPOTIFY_CLIENT_SECRET: Joi.string()
    .empty('')
    .when('SPOTIFY_CLIENT_ID', { is: Joi.exist(), then: Joi.required(), otherwise: Joi.optional() })
    .messages({ 'any.required': 'SPOTIFY_CLIENT_SECRET is required when SPOTIFY_CLIENT_ID is set' }),
  SPOTIFY_API_BASE_URL: Joi.string()
    .uri({ scheme: ['https', 'http'] })
    .default('https://api.spotify.com/v1'),
  SPOTIFY_TOKEN_URL: Joi.string()
    .uri({ scheme: ['https', 'http'] })
    .default('https://accounts.spotify.com/api/token'),
  // Optional: without it each instance caches in memory. Hosted Redis such as Upstash uses rediss://.
  REDIS_URL: Joi.string()
    .uri({ scheme: ['redis', 'rediss'] })
    .empty('')
    .optional(),
  CORS_ORIGINS: Joi.string().default('*'),
  UPSTREAM_TIMEOUT_MS: Joi.number().integer().min(500).max(30_000).default(8_000),
  // Accounts, libraries, playlists and groups live in Postgres. Without it only catalog search runs.
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .empty('')
    .optional(),
  // auto: TLS for any host but localhost, which is what hosted Postgres (Neon, Supabase) needs.
  DATABASE_SSL: Joi.string().valid('auto', 'require', 'off').default('auto'),
  // Serverless instances each hold their own pool, so keep it small.
  DATABASE_POOL_MAX: Joi.number().integer().min(1).max(50).default(3),
  // Signs access tokens. Needed whenever DATABASE_URL is set; use 32+ random characters.
  JWT_ACCESS_SECRET: Joi.string()
    .min(32)
    .empty('')
    .when('DATABASE_URL', { is: Joi.exist(), then: Joi.required(), otherwise: Joi.optional() })
    .messages({ 'any.required': 'JWT_ACCESS_SECRET is required when DATABASE_URL is set' }),
  JWT_ACCESS_TTL_SECONDS: Joi.number().integer().min(60).max(86_400).default(900),
  // The longest a sign-in lasts. Refreshing never stretches it past this many days after signing in.
  REFRESH_TOKEN_TTL_DAYS: Joi.number().integer().min(1).max(30).default(30),
  // Passkeys. The web app's host name, such as my-fav-to-watch.vercel.app. Without it, the first https
  // origin in CORS_ORIGINS is used (localhost outside production).
  WEBAUTHN_RP_ID: Joi.string().hostname().lowercase().empty('').optional(),
  WEBAUTHN_RP_NAME: Joi.string().max(60).default('My Fav to Watch'),
  // Comma-separated web origins that may use passkeys. Without it, the CORS_ORIGINS on the RP ID's domain.
  WEBAUTHN_ORIGINS: Joi.string().empty('').optional(),
});

/** Validates the environment once at boot and stops the process on the first bad value. */
export const validateEnv = (raw: Record<string, unknown>): Env => {
  const { value, error } = ENV_SCHEMA.validate(raw, { abortEarly: false, allowUnknown: true, convert: true });

  if (error) {
    throw new Error(`Invalid environment: ${error.details.map((detail) => detail.message).join('; ')}`);
  }

  return value;
};
