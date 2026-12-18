import { randomInt } from 'node:crypto';

/** No 0, O, 1 or I, so a code read aloud or from a screen is not misread. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const INVITE_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

export const makeInviteCode = (): string => {
  const part = (): string => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

  return `${part()}-${part()}`;
};

/** Accepts "frdy mvie", "FRDYMVIE" or "FRDY-MVIE". */
export const normalizeCode = (code: string): string => {
  const compact = code.toUpperCase().replace(/[^A-Z0-9]/g, '');

  return compact.length === 8 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact;
};
