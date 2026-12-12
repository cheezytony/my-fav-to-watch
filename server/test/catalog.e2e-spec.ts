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

  it.each([
    ['a missing query', ''],
    ['a one-letter query', '?q=a'],
    ['an unknown kind', '?q=lagos&kind=podcast'],
    ['a limit over 20', '?q=lagos&limit=50'],
    ['an unknown parameter', '?q=lagos&page=2'],
  ])('refuses %s', async (_label, query) => {
    const response = await request(app.getHttpServer()).get(`/api/v1/catalog/search${query}`).expect(400);

    expect(response.body).toEqual({
      data: null,
      meta: null,
      error: expect.objectContaining({ code: 'VALIDATION_FAILED' }),
    });
    expect(Array.isArray(response.body.error.details)).toBe(true);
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

    expect(response.body).toEqual({ data: { status: 'ok', cache: 'up' }, meta: null, error: null });
  });

  it('answers unknown routes in the envelope', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/nope').expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
