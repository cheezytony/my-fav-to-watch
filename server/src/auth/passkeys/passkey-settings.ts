import type { Env } from '../../config/env.validation.js';

/** One web address that may use passkeys, and the RP ID the browser is told to make or find them under. */
export type PasskeySite = { origin: string; rpId: string };

/** The web addresses allowed to use passkeys. The first one is used when a request names no address. */
export type PasskeySettings = { rpName: string; sites: PasskeySite[] };

type SettingsEnv = Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS' | 'WEBAUTHN_RP_NAME' | 'WEBAUTHN_ORIGINS'>;

const LOCAL_ORIGIN = 'http://localhost:8081';

const normalise = (origin: string): string => origin.trim().replace(/\/+$/, '').toLowerCase();

const list = (raw: string | undefined): string[] => (raw ?? '').split(',').map(normalise).filter(Boolean);

const hostOf = (origin: string): string | null => {
  try {
    return new URL(origin).hostname;
  } catch {
    return null;
  }
};

const isHttps = (origin: string): boolean => origin.startsWith('https://');

/** Browsers only offer passkeys over https, apart from localhost while developing. */
const isSecure = (origin: string): boolean => isHttps(origin) || hostOf(origin) === 'localhost';

/**
 * Works out passkey settings from the environment. The allowed addresses are WEBAUTHN_ORIGINS, else
 * CORS_ORIGINS, else (outside production) the Expo web dev server on localhost; https ones come first.
 *
 * Each address is its own RP ID (its host name), so passkeys work on every listed address in every
 * browser. A passkey belongs to the address it was made on: on another address, add another passkey.
 * (vercel.app is a public suffix, so two *.vercel.app names can never share one RP ID.) Null means
 * passkeys are off.
 */
export const resolvePasskeySettings = (env: SettingsEnv): PasskeySettings | null => {
  const cors = env.CORS_ORIGINS.trim() === '*' ? [] : list(env.CORS_ORIGINS);
  let candidates = env.WEBAUTHN_ORIGINS ? list(env.WEBAUTHN_ORIGINS) : cors;

  if (!candidates.length && env.NODE_ENV !== 'production') {
    candidates = [LOCAL_ORIGIN];
  }

  const sites = [...new Set(candidates)]
    .filter((origin) => hostOf(origin) && isSecure(origin))
    .sort((a, b) => Number(isHttps(b)) - Number(isHttps(a)))
    .map((origin) => ({ origin, rpId: hostOf(origin) as string }));

  return sites.length ? { rpName: env.WEBAUTHN_RP_NAME, sites } : null;
};

/**
 * The site a passkey request comes from, by the browser's Origin header. A request with no Origin
 * (not from a browser) gets the first site. Null means that address isn't allowed to use passkeys.
 */
export const passkeySiteFor = (settings: PasskeySettings, origin: string | undefined): PasskeySite | null => {
  if (!origin) {
    return settings.sites[0];
  }

  const wanted = normalise(origin);

  return settings.sites.find((site) => site.origin === wanted) ?? null;
};
