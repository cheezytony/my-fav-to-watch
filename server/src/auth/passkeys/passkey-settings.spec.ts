import { resolvePasskeySettings } from './passkey-settings.js';

const BASE = { NODE_ENV: 'production' as const, CORS_ORIGINS: '*', WEBAUTHN_RP_NAME: 'My Fav to Watch' };

describe('resolvePasskeySettings', () => {
  it('takes the RP ID from the first https CORS origin and keeps only origins on it', () => {
    expect(
      resolvePasskeySettings({
        ...BASE,
        CORS_ORIGINS: 'http://localhost:8081, https://my-fav-to-watch.vercel.app/, https://other.example.com',
      }),
    ).toEqual({
      rpId: 'my-fav-to-watch.vercel.app',
      rpName: 'My Fav to Watch',
      origins: ['https://my-fav-to-watch.vercel.app'],
    });
  });

  it('lets explicit settings win', () => {
    expect(
      resolvePasskeySettings({
        ...BASE,
        CORS_ORIGINS: 'https://a.example.com',
        WEBAUTHN_RP_ID: 'example.org',
        WEBAUTHN_ORIGINS: 'https://example.org,https://app.example.org,http://example.org',
      }),
    ).toEqual(
      expect.objectContaining({ rpId: 'example.org', origins: ['https://example.org', 'https://app.example.org'] }),
    );
  });

  it('is off in production with nothing to go on', () => {
    expect(resolvePasskeySettings(BASE)).toBeNull();
  });

  it('falls back to the local web dev server outside production', () => {
    expect(resolvePasskeySettings({ ...BASE, NODE_ENV: 'development' })).toEqual(
      expect.objectContaining({ rpId: 'localhost', origins: ['http://localhost:8081'] }),
    );
  });

  it('is off when no origin matches the RP ID', () => {
    expect(
      resolvePasskeySettings({ ...BASE, CORS_ORIGINS: 'https://a.example.com', WEBAUTHN_RP_ID: 'b.example.com' }),
    ).toBeNull();
  });
});
