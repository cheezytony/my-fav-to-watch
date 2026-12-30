import { passkeySiteFor, resolvePasskeySettings } from './passkey-settings.js';

const BASE = { NODE_ENV: 'production' as const, CORS_ORIGINS: '*', WEBAUTHN_RP_NAME: 'My Fav to Watch' };

describe('resolvePasskeySettings', () => {
  it('lets every https CORS origin use passkeys under its own host, https first', () => {
    expect(
      resolvePasskeySettings({
        ...BASE,
        CORS_ORIGINS:
          'http://localhost:8081, https://my-fav-to-watch.vercel.app/, https://MyFaveToWatch.vercel.app, http://plain.example.com',
      }),
    ).toEqual({
      rpName: 'My Fav to Watch',
      sites: [
        { origin: 'https://my-fav-to-watch.vercel.app', rpId: 'my-fav-to-watch.vercel.app' },
        { origin: 'https://myfavetowatch.vercel.app', rpId: 'myfavetowatch.vercel.app' },
        { origin: 'http://localhost:8081', rpId: 'localhost' },
      ],
    });
  });

  it('takes WEBAUTHN_ORIGINS over CORS_ORIGINS', () => {
    expect(
      resolvePasskeySettings({
        ...BASE,
        CORS_ORIGINS: 'https://a.example.com',
        WEBAUTHN_ORIGINS: 'https://b.example.com,https://c.example.com',
      })?.sites.map((site) => site.origin),
    ).toEqual(['https://b.example.com', 'https://c.example.com']);
  });

  it('is off in production with nothing to go on', () => {
    expect(resolvePasskeySettings(BASE)).toBeNull();
    expect(resolvePasskeySettings({ ...BASE, CORS_ORIGINS: 'http://plain.example.com' })).toBeNull();
  });

  it('falls back to the local web dev server outside production', () => {
    expect(resolvePasskeySettings({ ...BASE, NODE_ENV: 'development' })?.sites).toEqual([
      { origin: 'http://localhost:8081', rpId: 'localhost' },
    ]);
  });
});

describe('passkeySiteFor', () => {
  const settings = resolvePasskeySettings({
    ...BASE,
    CORS_ORIGINS: 'https://my-fav-to-watch.vercel.app,https://myfavetowatch.vercel.app',
  })!;

  it('picks the site the request comes from', () => {
    expect(passkeySiteFor(settings, 'https://myfavetowatch.vercel.app')).toEqual({
      origin: 'https://myfavetowatch.vercel.app',
      rpId: 'myfavetowatch.vercel.app',
    });
  });

  it('uses the first site when the request names no origin', () => {
    expect(passkeySiteFor(settings, undefined)?.rpId).toBe('my-fav-to-watch.vercel.app');
  });

  it('refuses an address that is not listed', () => {
    expect(passkeySiteFor(settings, 'https://evil.example.com')).toBeNull();
    expect(passkeySiteFor(settings, 'https://sub.my-fav-to-watch.vercel.app')).toBeNull();
  });
});
