import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/** scrypt with OWASP's minimum cost; stored as scrypt$N$r$p$salt$hash so the cost can rise later. */
const COST = { N: 2 ** 15, r: 8, p: 1 } as const;
const KEY_LENGTH = 64;
// N * r * 128 bytes, plus headroom: Node refuses scrypt calls above its default 32 MB limit.
const MAX_MEMORY = 128 * COST.N * COST.r * 2;

const derive = (password: string, salt: Buffer, N: number, r: number, p: number): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(
      password.normalize('NFKC'),
      salt,
      KEY_LENGTH,
      { N, r, p, maxmem: Math.max(MAX_MEMORY, 128 * N * r * 2) },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });

export const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST.N, COST.r, COST.p);

  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64url'), key.toString('base64url')].join('$');
};

export const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
  const [scheme, n, r, p, salt, hash] = stored.split('$');

  if (scheme !== 'scrypt' || !salt || !hash) {
    return false;
  }

  const expected = Buffer.from(hash, 'base64url');
  const actual = await derive(password, Buffer.from(salt, 'base64url'), Number(n), Number(r), Number(p));

  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

/** A hash to check against when the email is unknown, so a miss takes as long as a wrong password. */
let decoy: Promise<string> | undefined;

export const decoyHash = (): Promise<string> => {
  decoy ??= hashPassword(randomBytes(12).toString('hex'));

  return decoy;
};
