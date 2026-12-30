import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { configureApp } from '../src/bootstrap.js';
import { createTestModule, type TestApp } from './testing-module.js';

describe('Catalog API (e2e)', () => {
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

  it('searches films, shows, albums and tracks in one envelope', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'mission impossible' })
      .expect(200);

    expect(response.body.error).toBeNull();
    expect(response.body.meta).toEqual(
      expect.objectContaining({ query: 'mission impossible', kind: 'all', sources: { tmdb: 'ok', musicbrainz: 'ok' } }),
    );
    expect(response.body.meta.attribution).toMatch(/TMDB/);
    expect(response.body.data[0]).toEqual(
      expect.objectContaining({
        id: 'tmm_954',
        kind: 'movie',
        creator: 'Brian De Palma',
        cast: ['Tom Cruise'],
        detail: '1h 50m',
      }),
    );
  });

  it('suggests trending films and shows and albums from the chosen music genres', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/suggestions')
      .query({ genres: 'Thriller,Drama', music: 'Afrobeats', limit: 10 })
      .expect(200);

    expect(response.body.meta.sources).toEqual({ tmdb: 'ok', itunes: 'ok' });
    // Thriller puts Fallout ahead of the 1996 film, and the kinds are mixed.
    expect(response.body.data.map((item: { id: string }) => item.id).slice(0, 3)).toEqual([
      'tmm_353081',
      'ita_1440833098',
      'tmt_95396',
    ]);
    expect(test.http.calls.some((call) => call.url.includes('/trending/movie/week'))).toBe(true);
    expect(test.http.calls.some((call) => call.source === 'itunes' && call.url.includes('term=Afrobeats'))).toBe(true);
  });

  it('refuses a malformed genre in suggestions', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/catalog/suggestions?genres=<script>').expect(400);

    expect(response.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('answers a repeat search from the cache without calling the providers again', async () => {
    const first = await request(app.getHttpServer()).get('/api/v1/catalog/search?q=mission').expect(200);
    const callsAfterFirst = test.http.calls.length;
    const second = await request(app.getHttpServer()).get('/api/v1/catalog/search?q=MISSION ').expect(200);

    expect(first.headers['x-cache']).toBe('MISS');
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body.meta.cached).toBe(true);
    expect(second.body.data).toEqual(first.body.data);
    expect(test.http.calls).toHaveLength(callsAfterFirst);
  });

  it('filters by kind and limit', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/search?q=essence&kind=track&limit=1')
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toEqual(
      expect.objectContaining({ kind: 'track', creator: 'Wizkid feat. Tems', album: 'Made in Lagos' }),
    );
    expect(response.body.meta.sources).toEqual({ musicbrainz: 'ok' });
  });

  it('searches anime: animated Japanese films and shows, and nothing else', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'spirit', kind: 'anime' })
      .expect(200);

    expect(response.body.meta).toEqual(expect.objectContaining({ kind: 'anime', sources: { tmdb: 'ok' } }));
    expect(response.body.data).toEqual([
      expect.objectContaining({ id: 'tmm_129', kind: 'movie', title: 'Spirited Away', anime: true }),
      expect.objectContaining({ id: 'tmt_209867', kind: 'show', anime: true }),
    ]);
    // Music is never asked: anime is films and shows only.
    expect(test.http.calls.some((call) => call.source !== 'tmdb')).toBe(false);
  });

  it('marks anime in an ordinary search and leaves the flag off everything else', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'spirit', kind: 'movie' })
      .expect(200);
    const flags = Object.fromEntries(
      response.body.data.map((item: { id: string; anime?: boolean }) => [item.id, item.anime ?? null]),
    );

    expect(flags).toEqual({ tmm_9023: null, tmm_129: true, tmm_670: null });
  });

  it('keeps anime and plain searches apart in the cache', async () => {
    await request(app.getHttpServer()).get('/api/v1/catalog/search').query({ q: 'spirit', kind: 'movie' }).expect(200);

    const anime = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'spirit', kind: 'anime' })
      .expect(200);

    expect(anime.body.meta.cached).toBe(false);
    expect(anime.body.data.map((item: { id: string }) => item.id)).toEqual(['tmm_129', 'tmt_209867']);
  });

  it.each([
    ['a missing query', ''],
    ['a one-letter query', '?q=a'],
    ['an unknown kind', '?q=lagos&kind=podcast'],
    ['a limit over 20', '?q=lagos&limit=50'],
    ['an unknown parameter', '?q=lagos&page=2'],
    ['a country that is not a code', '?q=lagos&country=Nigeria'],
    ['a year out of range', '?q=lagos&yearFrom=1200'],
    ['a genre with Lucene syntax', '?q=lagos&genre=pop)%20OR%20tag:(x'],
    ['a second country that is not a code', '?q=lagos&country=NG,Ghana'],
    ['a year span that is not one', '?q=lagos&years=1990s'],
    ['a year span out of range', '?q=lagos&years=2010-2019,1200-1300'],
    ['more than ten genres', `?q=lagos&genre=${Array.from({ length: 11 }, (_, i) => `Genre${i}`).join(',')}`],
  ])('refuses %s', async (_label, query) => {
    const response = await request(app.getHttpServer()).get(`/api/v1/catalog/search${query}`).expect(400);

    expect(response.body).toEqual({
      data: null,
      meta: null,
      error: expect.objectContaining({ code: 'VALIDATION_FAILED' }),
    });
    expect(response.body.error.details).toEqual(expect.any(Object));
    expect(Object.values(response.body.error.details as Record<string, unknown>)).toEqual(
      expect.arrayContaining([expect.any(String)]),
    );
  });

  it('filters films by genre, country and years, and asks TMDB for an exact year', async () => {
    const adventure = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'mission', kind: 'movie', genre: 'Adventure', country: 'gb' })
      .expect(200);

    expect(adventure.body.data.map((item: { id: string }) => item.id)).toEqual(['tmm_954']);
    expect(adventure.body.meta.filters).toEqual({ genres: ['Adventure'], countries: ['GB'] });

    const year = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'mission', kind: 'movie', yearFrom: 2018, yearTo: 2018 })
      .expect(200);

    expect(year.body.data).toEqual([expect.objectContaining({ id: 'tmm_353081', country: 'US' })]);
    expect(test.http.calls.some((call) => call.url.includes('primary_release_year=2018'))).toBe(true);
  });

  it('takes several values of each filter and passes a title that matches any of them', async () => {
    const ids = async (query: Record<string, string | string[]>): Promise<string[]> => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/catalog/search')
        .query({ q: 'mission', kind: 'movie', ...query })
        .expect(200);

      return (response.body.data as { id: string }[]).map((item) => item.id).sort();
    };

    expect(await ids({ genre: 'Adventure,Thriller' })).toEqual(['tmm_353081', 'tmm_954']);
    expect(await ids({ genre: ['Adventure', 'Comedy'] })).toEqual(['tmm_954']);
    expect(await ids({ country: 'kr,GB' })).toEqual(['tmm_954']);
    expect(await ids({ years: '1990-1999,2018' })).toEqual(['tmm_353081', 'tmm_954']);
    expect(await ids({ years: '-1979,2020-' })).toEqual([]);
    expect(await ids({ years: '1990-1999', genre: 'Thriller,Adventure', country: 'US' })).toEqual(['tmm_954']);
  });

  it('echoes the filters merged and sorted, old single values included', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({
        q: 'mission',
        kind: 'movie',
        years: '2000-2009',
        yearFrom: 2010,
        yearTo: 2019,
        genre: 'Thriller,Action',
        country: 'US',
      })
      .expect(200);

    expect(response.body.meta.filters).toEqual({
      years: [{ from: 2000, to: 2019 }],
      genres: ['Action', 'Thriller'],
      countries: ['US'],
    });
  });

  it('puts music filters into the MusicBrainz query', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'made in lagos', kind: 'album', genre: 'Afrobeats', country: 'NG', yearFrom: 2020, yearTo: 2029 })
      .expect(200);
    const query = new URL(test.http.calls.at(-1)?.url ?? 'http://x').searchParams.get('query');

    expect(query).toContain('AND date:[2020 TO 2029] AND tag:"afrobeats" AND country:NG');

    await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({
        q: 'made in lagos',
        kind: 'album',
        genre: 'Afrobeats,Afropop',
        country: 'NG,GH',
        years: '2010-2019,2020-2029',
      })
      .expect(200);
    const several = new URL(test.http.calls.at(-1)?.url ?? 'http://x').searchParams.get('query');

    expect(several).toContain(
      'AND date:[2010 TO 2029] AND (tag:"afrobeats" OR tag:"afropop") AND (country:GH OR country:NG)',
    );
    expect(response.body.data[0]).toEqual(expect.objectContaining({ title: 'Made in Lagos', country: 'NG' }));
  });

  it('keeps filtered and unfiltered searches apart in the cache', async () => {
    await request(app.getHttpServer()).get('/api/v1/catalog/search').query({ q: 'mission', kind: 'movie' }).expect(200);

    const filtered = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'mission', kind: 'movie', country: 'KR' })
      .expect(200);

    expect(filtered.body.data).toEqual([]);
  });

  it('pages through results with the cursor in meta', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'mission', kind: 'movie', limit: 1 })
      .expect(200);

    expect(first.body.meta).toEqual(
      expect.objectContaining({ pageSize: 1, count: 1, cursor: null, nextCursor: 'm1', hasMore: true }),
    );

    const second = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'mission', kind: 'movie', limit: 1, cursor: first.body.meta.nextCursor })
      .expect(200);

    expect(second.body.data.map((item: { id: string }) => item.id)).toEqual(['tmm_954']);
    expect(second.body.meta).toEqual(expect.objectContaining({ cursor: 'm1', nextCursor: null, hasMore: false }));
    expect(second.headers['x-cache']).toBe('MISS');
  });

  it.each(['nope', 'm1.m2', 'm999'])('refuses the cursor %p', async (cursor) => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/catalog/search')
      .query({ q: 'mission', cursor })
      .expect(400);

    expect(response.body.error).toEqual(expect.objectContaining({ code: 'VALIDATION_FAILED' }));
    expect(response.body.error.details).toHaveProperty('cursor');
  });

  it('returns what it has when TMDB is down', async () => {
    test.http.tmdbDown = true;

    const response = await request(app.getHttpServer()).get('/api/v1/catalog/search?q=essence').expect(200);

    expect(response.body.meta.sources).toEqual({ tmdb: 'unavailable', musicbrainz: 'ok' });
    expect(response.body.data.length).toBeGreaterThan(0);
  });

  it('answers 502 when every source is down', async () => {
    test.http.tmdbDown = true;
    test.http.musicBrainzDown = true;
    test.http.itunesDown = true;

    const response = await request(app.getHttpServer()).get('/api/v1/catalog/search?q=essence').expect(502);

    expect(response.body.error).toEqual(expect.objectContaining({ code: 'UPSTREAM_UNAVAILABLE' }));
    expect(response.body.data).toBeNull();
  });

  it('echoes a safe request id and makes one when it is missing or unsafe', async () => {
    const given = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('x-request-id', 'web-4f2a9c1e')
      .expect(200);
    const made = await request(app.getHttpServer()).get('/api/v1/health').set('x-request-id', 'bad id!').expect(200);

    expect(given.headers['x-request-id']).toBe('web-4f2a9c1e');
    expect(made.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('reports health with the cache state', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(response.body).toEqual({
      data: { status: 'ok', cache: 'up', cacheStore: 'memory', database: 'off' },
      meta: null,
      error: null,
    });
  });

  it('answers unknown routes in the envelope', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/nope').expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('answers account routes with 503 when there is no database', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/auth/login').send({}).expect(503);

    expect(response.body).toEqual({
      data: null,
      meta: null,
      error: expect.objectContaining({ code: 'ACCOUNTS_UNAVAILABLE' }),
    });
  });
});
