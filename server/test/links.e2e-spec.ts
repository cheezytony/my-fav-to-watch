import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { configureApp } from '../src/bootstrap.js';
import { createTestModule, type TestApp } from './testing-module.js';

describe('Title links (e2e)', () => {
  let test: TestApp;
  let app: INestApplication;

  beforeEach(async () => {
    test = await createTestModule();
    app = test.module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('lists where a film streams, rents and sells in the country asked for', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/tmm_954/links')
      .query({ region: 'ng', title: 'Mission: Impossible' })
      .expect(200);

    const data = response.body.data;

    expect(data.type).toBe('watch');
    expect(data.region).toBe('NG');
    expect(data.regions).toEqual(['NG', 'US']);
    expect(data.pageUrl).toBe('https://www.themoviedb.org/movie/954-mission-impossible/watch?locale=NG');
    // Showmax first by JustWatch's order; it has no search link, so it opens the TMDB watch page.
    expect(data.offers.stream).toEqual([
      expect.objectContaining({ name: 'Showmax', direct: false, url: data.pageUrl }),
      expect.objectContaining({
        name: 'Netflix',
        direct: true,
        url: 'https://www.netflix.com/search?q=Mission%3A%20Impossible',
        logoUrl: 'https://image.tmdb.org/t/p/w92/netflix.jpg',
      }),
    ]);
    // Netflix with ads isn't repeated under free.
    expect(data.offers.free).toEqual([]);
    expect(data.offers.rent).toEqual([expect.objectContaining({ name: 'Apple TV', direct: true })]);
    expect(response.body.meta.attribution).toMatch(/JustWatch/);
  });

  it('uses the country the request comes from when none is asked for, and caches each answer', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/tmm_954/links?title=Mission')
      .set('x-vercel-ip-country', 'US')
      .expect(200);
    const providerCalls = test.http.calls.filter((call) => call.url.endsWith('/watch/providers')).length;
    const second = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/tmm_954/links?title=Mission')
      .set('x-vercel-ip-country', 'US')
      .expect(200);
    // Another country reads TMDB's cached answer rather than calling again.
    const other = await request(app.getHttpServer()).get('/api/v1/catalog/items/tmm_954/links?title=Mission&region=GB');

    expect(first.body.data.region).toBe('US');
    expect(first.body.data.offers.stream[0]).toEqual(
      expect.objectContaining({ name: 'Amazon Prime Video', url: 'https://www.primevideo.com/search?phrase=Mission' }),
    );
    expect(first.headers['x-cache']).toBe('MISS');
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body.meta.cached).toBe(true);
    expect(other.body.data.offers).toEqual({ stream: [], free: [], rent: [], buy: [] });
    expect(test.http.calls.filter((call) => call.url.endsWith('/watch/providers'))).toHaveLength(providerCalls);
  });

  it('opens the exact Apple Music and Deezer pages for an iTunes track, and searches on the other apps', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/itt_1440833265/links')
      .query({ region: 'NG', title: 'Essence (feat. Tems)', creator: 'Wizkid' })
      .expect(200);

    expect(response.body.data.type).toBe('listen');
    expect(response.body.data.links).toEqual([
      { service: 'spotify', label: 'Spotify', url: 'https://open.spotify.com/search/Essence%20Wizkid', exact: false },
      { service: 'appleMusic', label: 'Apple Music', url: 'https://music.apple.com/ng/song/1440833265', exact: true },
      {
        service: 'youtubeMusic',
        label: 'YouTube Music',
        url: 'https://music.youtube.com/search?q=Essence%20Wizkid',
        exact: false,
      },
      {
        service: 'youtube',
        label: 'YouTube',
        url: 'https://www.youtube.com/results?search_query=Essence%20Wizkid',
        exact: false,
      },
      { service: 'deezer', label: 'Deezer', url: 'https://www.deezer.com/track/1102672222', exact: true },
      {
        service: 'audiomack',
        label: 'Audiomack',
        url: 'https://audiomack.com/search?q=Essence%20Wizkid',
        exact: false,
      },
    ]);
    // No Spotify keys in tests, so Spotify is never called.
    expect(test.http.calls.some((call) => call.source === 'spotify')).toBe(false);
    expect(test.http.calls.find((call) => call.source === 'deezer')?.url).toContain('/search?q=Essence+Wizkid');
  });

  it('matches a MusicBrainz album on iTunes for its Apple Music page, and ignores a bad Deezer link', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/mba_0b1f/links?region=NG&title=Made in Lagos&creator=Wizkid')
      .expect(200);
    const links = response.body.data.links as { service: string; url: string; exact: boolean }[];

    expect(links.find((link) => link.service === 'appleMusic')).toEqual(
      expect.objectContaining({ url: 'https://music.apple.com/ng/album/1440833098', exact: true }),
    );
    expect(links.find((link) => link.service === 'deezer')).toEqual(
      expect.objectContaining({ url: 'https://www.deezer.com/search/Made%20in%20Lagos%20Wizkid', exact: false }),
    );
  });

  it('still gives every app a search when iTunes and Deezer are down', async () => {
    test.http.itunesDown = true;
    test.http.deezerDown = true;

    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/mbt_50693c40/links?region=NG&title=Essence&creator=Wizkid')
      .expect(200);

    expect(
      response.body.data.links.map((link: { service: string; exact: boolean }) => [link.service, link.exact]),
    ).toEqual([
      ['spotify', false],
      ['appleMusic', false],
      ['youtubeMusic', false],
      ['youtube', false],
      ['deezer', false],
      ['audiomack', false],
    ]);
    expect(response.body.data.links[1].url).toBe('https://music.apple.com/ng/search?term=Essence%20Wizkid');
    // Searches only, so the answer is kept for an hour, not a week.
    expect(response.body.meta.cached).toBe(false);
  });

  it('opens the exact Spotify page when Spotify keys are set', async () => {
    await app.close();
    process.env.SPOTIFY_CLIENT_ID = 'test-client';
    process.env.SPOTIFY_CLIENT_SECRET = 'test-secret';

    try {
      test = await createTestModule();
      app = test.module.createNestApplication({ logger: false });
      configureApp(app);
      await app.init();

      const response = await request(app.getHttpServer())
        .get('/api/v1/catalog/items/itt_1440833265/links?region=NG&title=Essence (feat. Tems)&creator=Wizkid')
        .expect(200);

      expect(response.body.data.links[0]).toEqual(
        expect.objectContaining({ url: 'https://open.spotify.com/track/5FG7Tl93LdH117jEKYl3Cm', exact: true }),
      );
      expect(test.http.posts).toHaveLength(1);
      expect(test.http.posts[0].headers?.Authorization).toMatch(/^Basic /);
      expect(test.http.calls.find((call) => call.source === 'spotify')?.headers?.Authorization).toBe(
        'Bearer spotify-app-token',
      );
    } finally {
      delete process.env.SPOTIFY_CLIENT_ID;
      delete process.env.SPOTIFY_CLIENT_SECRET;
    }
  });

  it('says a title is unknown when there is nothing to name it by', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/catalog/items/mbt_abc/links').expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('refuses a malformed country', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/tmm_954/links?region=Nigeria&title=x')
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('says so when TMDB is down for a film', async () => {
    test.http.tmdbDown = true;

    const response = await request(app.getHttpServer()).get('/api/v1/catalog/items/tmm_1/links?title=x').expect(502);

    expect(response.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
  });
});
