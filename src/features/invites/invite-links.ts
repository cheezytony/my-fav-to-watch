import { APP_URL } from '@/config/app-url';

export type ScanResult = { type: 'code'; code: string } | { type: 'profile'; handle: string } | { type: 'unknown' };

const CODE = /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/;

/** A playlist or group invite. It is a web address, so any phone camera can open it. */
export const joinLink = (code: string): string => `${APP_URL}/join/${code}`;

/** The message a friend invite is shared with. Its link works for people with no profile yet. */
export const friendInviteText = (code: string): string =>
  `Join me on My Fav to Watch, so we can see each other’s reviews and swap picks: ${joinLink(code)} (or type the code ${code} in the app)`;

/** A public profile. */
export const profileLink = (handle: string): string => `${APP_URL}/u/${handle}`;

/** A playlist's own page. */
export const playlistLink = (id: string): string => `${APP_URL}/playlist/${id}`;

const formatCode = (raw: string): string => {
  const clean = raw.replace(/-/g, '').toUpperCase();

  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
};

/** Reads a scanned QR value: one of our links, or a bare invite code. */
export const parseScan = (value: string): ScanResult => {
  const trimmed = value.trim();
  const join = trimmed.match(/\/join\/([A-Za-z0-9-]{8,9})\/?$/);

  if (join && CODE.test(join[1].toUpperCase())) {
    return { type: 'code', code: formatCode(join[1]) };
  }

  const profile = trimmed.match(/\/u\/([a-z0-9_.]{3,24})\/?$/i);

  if (profile) {
    return { type: 'profile', handle: profile[1].toLowerCase() };
  }

  if (CODE.test(trimmed.toUpperCase())) {
    return { type: 'code', code: formatCode(trimmed) };
  }

  return { type: 'unknown' };
};
