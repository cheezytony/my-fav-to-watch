import { ACCOUNT_SCHEMA, PROFILE_SCHEMA, SIGN_IN_SCHEMA, STARTER_MAX, STARTER_SCHEMA, TASTE_SCHEMA } from '../schemas';
import { JOIN_SCHEMA } from '@/features/invites/schemas';

describe('onboarding profile schema', () => {
  const valid = { name: 'Ada Obi', handle: 'ada.watches' };

  it('accepts a normal profile', () => {
    expect(PROFILE_SCHEMA.isValidSync(valid)).toBe(true);
  });

  it('rejects handles with spaces, symbols or the wrong length', () => {
    ['ad', 'ada watches', 'ada!', 'a'.repeat(25)].forEach((handle) => {
      expect(PROFILE_SCHEMA.isValidSync({ ...valid, handle })).toBe(false);
    });
  });

  it('needs no email', () => {
    expect(PROFILE_SCHEMA.isValidSync({ name: 'Ada', handle: 'ada.watches' })).toBe(true);
  });
});

describe('account schemas', () => {
  const account = { email: 'ada@example.com', password: 'long enough', confirmPassword: 'long enough' };

  it('accepts a real email and matching passwords', () => {
    expect(ACCOUNT_SCHEMA.isValidSync(account)).toBe(true);
  });

  it('rejects a short password, a mismatch and a bad email', () => {
    expect(ACCOUNT_SCHEMA.isValidSync({ ...account, password: 'short', confirmPassword: 'short' })).toBe(false);
    expect(ACCOUNT_SCHEMA.isValidSync({ ...account, confirmPassword: 'different one' })).toBe(false);
    expect(ACCOUNT_SCHEMA.isValidSync({ ...account, email: 'ada' })).toBe(false);
  });

  it('signs in with any non-empty password', () => {
    expect(SIGN_IN_SCHEMA.isValidSync({ email: 'ada@example.com', password: 'x' })).toBe(true);
    expect(SIGN_IN_SCHEMA.isValidSync({ email: 'ada@example.com', password: '' })).toBe(false);
  });
});

describe('join code schema', () => {
  it('accepts codes with or without the dash', () => {
    expect(JOIN_SCHEMA.isValidSync({ code: 'FRDY-MVIE' })).toBe(true);
    expect(JOIN_SCHEMA.isValidSync({ code: 'frdymvie' })).toBe(true);
  });

  it('rejects an empty or short code', () => {
    expect(JOIN_SCHEMA.isValidSync({ code: '' })).toBe(false);
    expect(JOIN_SCHEMA.isValidSync({ code: 'ABC' })).toBe(false);
  });
});

describe('onboarding pick schemas', () => {
  it('lets people continue with no genres or any number of them', () => {
    expect(TASTE_SCHEMA.isValidSync({ favoriteGenres: [] })).toBe(true);
    expect(TASTE_SCHEMA.isValidSync({ favoriteGenres: ['Drama'] })).toBe(true);
    expect(TASTE_SCHEMA.isValidSync({ favoriteGenres: Array.from({ length: 60 }, (_, index) => `Genre ${index}`) })).toBe(true);
  });

  it('lets people start with no titles and keeps the server cap', () => {
    const ids = (count: number): string[] => Array.from({ length: count }, (_, index) => `tmdb_${index}`);

    expect(STARTER_SCHEMA.isValidSync({ starterItemIds: [] })).toBe(true);
    expect(STARTER_SCHEMA.isValidSync({ starterItemIds: ids(STARTER_MAX) })).toBe(true);
    expect(STARTER_SCHEMA.isValidSync({ starterItemIds: ids(STARTER_MAX + 1) })).toBe(false);
  });
});
