import { PROFILE_SCHEMA } from '../schemas';
import { JOIN_SCHEMA } from '@/features/invites/schemas';

describe('onboarding profile schema', () => {
  const valid = { name: 'Ada Obi', handle: 'ada.watches', email: 'ada@example.com' };

  it('accepts a normal profile', () => {
    expect(PROFILE_SCHEMA.isValidSync(valid)).toBe(true);
  });

  it('rejects handles with spaces, symbols or the wrong length', () => {
    ['ad', 'ada watches', 'ada!', 'a'.repeat(25)].forEach((handle) => {
      expect(PROFILE_SCHEMA.isValidSync({ ...valid, handle })).toBe(false);
    });
  });

  it('needs a real email', () => {
    expect(PROFILE_SCHEMA.isValidSync({ ...valid, email: 'ada' })).toBe(false);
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
