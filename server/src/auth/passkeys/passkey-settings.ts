import type { Env } from '../../config/env.validation.js';

/** Who the browser is told it's making a passkey for, and the web origins allowed to use it. */
export type PasskeySettings = { rpId: string; rpName: string; origins: string[] };

type SettingsEnv = Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS' | 'WEBAUTHN_RP_ID' | 'WEBAUTHN_RP_NAME' | 'WEBAUTHN_ORIGINS'>;

const LOCAL_ORIGIN = 'http://localhost:8081';

const list = (raw: string | undefined): string[] =>
  (raw ?? '')
    .split(',')
    .map((value) => value.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const hostOf = (origin: string): string | null => {
  try {
    return new URL(origin).hostname;
  } catch {
    return null;
  }
};

/** A passkey only works on its RP ID's host or a subdomain, and over https unless it's localhost. */
const belongsTo = (origin: string, rpId: string): boolean => {
  const host = hostOf(origin);

  if (!host || !(host === rpId || host.endsWith(`.${rpId}`))) {
    return false;
  }

  return origin.startsWith('https://') || host === 'localhost';
};

/**
 * Works out passkey settings from the environment. WEBAUTHN_RP_ID and WEBAUTHN_ORIGINS win when set;
 * otherwise they come from CORS_ORIGINS, preferring its first https origin. Outside production a bare
 * setup falls back to the Expo web dev server on localhost. Null means passkeys are off.
 */
export const resolvePasskeySettings = (env: SettingsEnv): PasskeySettings | null => {
  const cors = env.CORS_ORIGINS.trim() === '*' ? [] : list(env.CORS_ORIGINS);
  let candidates = env.WEBAUTHN_ORIGINS ? list(env.WEBAUTHN_ORIGINS) : cors;

  if (!candidates.length && env.NODE_ENV !== 'production') {
    candidates = [LOCAL_ORIGIN];
  }

  const preferred = candidates.find((origin) => origin.startsWith('https://')) ?? candidates[0];
  const rpId = env.WEBAUTHN_RP_ID ?? (preferred ? hostOf(preferred) : null);

  if (!rpId) {
    return null;
  }

  const origins = candidates.filter((origin) => belongsTo(origin, rpId));

  return origins.length ? { rpId, rpName: env.WEBAUTHN_RP_NAME, origins } : null;
};
