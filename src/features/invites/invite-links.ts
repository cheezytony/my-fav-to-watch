export type ScanResult = { type: 'code'; code: string } | { type: 'profile'; handle: string } | { type: 'unknown' };

const CODE = /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/;

/** What goes inside a QR code for a playlist or group invite. */
export const joinLink = (code: string): string => `my-fav-to-watch://join/${code}`;

/** What goes inside a profile QR code. */
export const profileLink = (handle: string): string => `my-fav-to-watch://u/${handle}`;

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
