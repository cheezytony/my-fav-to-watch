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

  it('gives exact music links from Odesli for an iTunes track, and searches on the main apps it missed', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/itt_1440833265/links')
      .query({ region: 'NG', title: 'Essence (feat. Tems)', creator: 'Wizkid' })
      .expect(200);

    expect(response.body.data.type).toBe('listen');
    expect(response.body.data.links).toEqual([
      {
        service: 'spotify',
        label: 'Spotify',
        url: 'https://open.spotify.com/track/0vjeOZ3Ft5jvAi9SBFJm1j',
        exact: true,
      },
      {
        service: 'appleMusic',
        label: 'Apple Music',
        url: 'https://geo.music.apple.com/ng/album/_/1440833098?i=1440833265',
        exact: true,
      },
      {
        service: 'youtubeMusic',
        label: 'YouTube Music',
        url: 'https://music.youtube.com/watch?v=jipQpjUA_o8',
        exact: true,
      },
      {
        service: 'youtube',
        label: 'YouTube',
        url: 'https://www.youtube.com/results?search_query=Essence%20Wizkid',
        exact: false,
      },
      { service: 'boomplay', label: 'Boomplay', url: 'https://www.boomplay.com/songs/30110330', exact: true },
    ]);
    const odesli = test.http.calls.find((call) => call.source === 'odesli');

    expect(odesli?.url).toContain('platform=itunes&type=song&id=1440833265&userCountry=NG');
  });

  it('matches a MusicBrainz album on iTunes first, then asks Odesli', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/mba_0b1f/links?region=NG&title=Made in Lagos&creator=Wizkid')
      .expect(200);

    expect(response.body.data.links[0]).toEqual(expect.objectContaining({ service: 'spotify', exact: true }));
    expect(test.http.calls.find((call) => call.source === 'odesli')?.url).toContain('type=album&id=1440833098');
  });

  it('falls back to searches on the main music apps when Odesli is down', async () => {
    test.http.odesliDown = true;

    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/items/itt_1440833265/links?region=NG&title=Essence&creator=Wizkid')
      .expect(200);

    expect(
      response.body.data.links.map((link: { service: string; exact: boolean }) => [link.service, link.exact]),
    ).toEqual([
      ['spotify', false],
      ['appleMusic', false],
      ['youtubeMusic', false],
      ['youtube', false],
    ]);
    expect(response.body.data.links[1].url).toBe('https://music.apple.com/ng/search?term=Essence%20Wizkid');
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
