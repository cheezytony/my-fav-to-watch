import { describePasskeyFailure, isPasskeyCancel, passkeyErrorMessage, passkeyName, passkeyUsage, removePasskeyConfirm } from '../passkeys';

describe('passkeyName', () => {
  it('names the browser and system', () => {
    expect(
      passkeyName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'),
    ).toBe('Chrome on macOS');
    expect(
      passkeyName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'),
    ).toBe('Safari on iOS');
    expect(passkeyName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0')).toBe(
      'Edge on Windows',
    );
    expect(passkeyName('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36')).toBe(
      'Chrome on Android',
    );
  });

  it('falls back to a plain name', () => {
    expect(passkeyName('')).toBe('Passkey');
  });
});

describe('passkey errors', () => {
  it('treats a closed prompt as a cancel', () => {
    expect(isPasskeyCancel({ name: 'NotAllowedError' })).toBe(true);
    expect(isPasskeyCancel({ code: 'ERROR_CEREMONY_ABORTED' })).toBe(true);
    expect(isPasskeyCancel({ name: 'InvalidStateError' })).toBe(false);
  });

  it('explains the failures people can act on', () => {
    expect(passkeyErrorMessage({ code: 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED' })).toMatch(/already has a passkey/);
    expect(passkeyErrorMessage({ code: 'ERROR_INVALID_RP_ID' })).toMatch(/web address/);
    expect(passkeyErrorMessage({ code: 'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY', message: 'raw' })).toMatch(/Try again/);
  });
});

describe('describePasskeyFailure', () => {
  it('stays quiet on a cancel, explains browser errors and passes API messages on', () => {
    const cancelled = Object.assign(new Error('The operation either timed out or was not allowed.'), { name: 'NotAllowedError' });

    expect(describePasskeyFailure(cancelled)).toBeNull();
    expect(describePasskeyFailure(Object.assign(new Error('x'), { code: 'ERROR_INVALID_DOMAIN' }))).toMatch(/web address/);
    expect(describePasskeyFailure({ code: 'PASSKEY_UNKNOWN', message: 'That passkey isn’t linked to an account here.' })).toBe(
      'That passkey isn’t linked to an account here.',
    );
  });
});

describe('removePasskeyConfirm', () => {
  it('warns when the passkey is the last way in from another device', () => {
    expect(removePasskeyConfirm('Chrome on macOS', true).message).toMatch(/only way to sign in/);
    expect(removePasskeyConfirm('Chrome on macOS', false).message).toMatch(/password manager/);
    expect(removePasskeyConfirm('Chrome on macOS', false).title).toBe('Remove “Chrome on macOS”?');
  });
});

describe('passkeyUsage', () => {
  const now = Date.parse('2026-12-26T12:00:00Z');

  it('says when it was last used', () => {
    expect(passkeyUsage(null, now)).toBe('Not used to sign in yet');
    expect(passkeyUsage('2026-12-26T11:59:40Z', now)).toBe('Used just now');
    expect(passkeyUsage('2026-12-26T11:30:00Z', now)).toBe('Used 30 min ago');
    expect(passkeyUsage('2026-12-23T12:00:00Z', now)).toBe('Used 3 d ago');
  });
});
