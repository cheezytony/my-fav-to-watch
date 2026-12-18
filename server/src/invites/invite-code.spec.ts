import { INVITE_CODE_PATTERN, makeInviteCode, normalizeCode } from './invite-code.js';

describe('invite codes', () => {
  it('makes codes of two groups of four unambiguous characters', () => {
    Array.from({ length: 50 }, makeInviteCode).forEach((code) => expect(code).toMatch(INVITE_CODE_PATTERN));
  });

  it('reads a code however it was typed', () => {
    expect(normalizeCode('frdy mvie')).toBe('FRDY-MVIE');
    expect(normalizeCode('FRDYMVIE')).toBe('FRDY-MVIE');
    expect(normalizeCode(' frdy-mvie ')).toBe('FRDY-MVIE');
  });
});
