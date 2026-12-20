import { UpstreamUnavailableException } from '../common/errors/app-exceptions.js';
import { createTestModule, type TestApp } from '../../test/testing-module.js';
import { CatalogService } from './catalog.service.js';

describe('CatalogService', () => {
  let app: TestApp;
  let service: CatalogService;

  beforeEach(async () => {
    app = await createTestModule();
    service = app.module.get(CatalogService);
  });

  afterEach(async () => {
    await app.module.close();
  });

  it('searches every kind and puts the closest title first', async () => {
    const { items, sources } = await service.search('Mission: Impossible', 'all', 12);

    expect(sources).toEqual({ tmdb: 'ok', musicbrainz: 'ok' });
    expect(items[0]).toEqual(expect.objectContaining({ id: 'tmm_954', title: 'Mission: Impossible' }));
    expect(new Set(items.map((item) => item.kind))).toEqual(new Set(['movie', 'show', 'album', 'track']));
  });

  it('skips results with no year', async () => {
    const { items } = await service.search('mission', 'movie', 12);

    expect(items.map((item) => item.id)).toEqual(['tmm_353081', 'tmm_954']);
  });

  it('keeps answering when one source is down', async () => {
    app.http.tmdbDown = true;

    const { items, sources } = await service.search('essence', 'all', 12);

    expect(sources).toEqual({ tmdb: 'unavailable', musicbrainz: 'ok' });
    expect(items.every((item) => item.source === 'musicbrainz')).toBe(true);
  });

  it('fails only when every source is down', async () => {
    app.http.tmdbDown = true;
    app.http.musicBrainzDown = true;
    app.http.itunesDown = true;

    await expect(service.search('essence', 'all', 12)).rejects.toBeInstanceOf(UpstreamUnavailableException);
  });

  it('falls back to iTunes for music when MusicBrainz is down', async () => {
    app.http.musicBrainzDown = true;

    const { items, sources } = await service.search('made in lagos', 'all', 12);

    expect(sources).toEqual({ tmdb: 'ok', musicbrainz: 'unavailable', itunes: 'ok' });
    expect(items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'ita_1440833098', kind: 'album', title: 'Made in Lagos', source: 'itunes' }),
        expect.objectContaining({ id: 'itt_1440833265', kind: 'track', album: 'Made in Lagos', detail: '4:08' }),
      ]),
    );
  });

  it('skips the iTunes fallback for a country search, since iTunes has no country of origin', async () => {
    app.http.musicBrainzDown = true;

    await expect(service.search('made in lagos', 'album', 5, { countries: ['NG'] })).rejects.toBeInstanceOf(
      UpstreamUnavailableException,
    );
    expect(app.http.calls.some((call) => call.source === 'itunes')).toBe(false);
  });

  it('leaves X-rated titles out of search, without reading the details of ones the search already flags', async () => {
    const { items } = await service.search('mission', 'all', 20);
    const paths = app.http.calls.map((call) => new URL(call.url).pathname);

    expect(items.map((item) => item.id)).not.toContain('tmm_777001');
    expect(items.map((item) => item.id)).not.toContain('tmm_777002');
    expect(paths).not.toContain('/3/movie/777001');
    expect(paths).toContain('/3/movie/777002');
  });

  it('leaves X-rated titles out of suggestions', async () => {
    const { items } = await service.suggestions([], [], 20);
    const ids = items.map((item) => item.id);

    expect(ids).toContain('tmm_353081');
    expect(ids).not.toContain('tmm_777001');
    expect(ids).not.toContain('tmm_777002');
  });

  it('answers a repeated search from the cache', async () => {
    await service.search('severance', 'show', 5);

    const callsAfterFirst = app.http.calls.length;

    await service.search('  SEVERANCE ', 'show', 5);

    expect(app.http.calls.length).toBe(callsAfterFirst);
    expect(app.store.keys().some((key) => key.startsWith('search:tmdb:show:'))).toBe(true);
  });

  it('caches title details so a new search for the same film skips them', async () => {
    await service.search('fallout', 'movie', 5);
    app.http.calls.length = 0;
    await service.search('mission impossible fallout', 'movie', 5);

    expect(app.http.calls.map((call) => new URL(call.url).pathname)).toEqual(['/3/search/movie']);
  });

  describe('pages', () => {
    it('gives the first page and a cursor for the next when a kind has more', async () => {
      const first = await service.search('mission', 'movie', 1);

      expect(first.items.map((item) => item.id)).toEqual(['tmm_353081']);
      expect(first.nextCursor).toEqual({ movie: 1 });
    });

    it('carries on from the cursor without repeating a title, and ends there', async () => {
      const second = await service.search('mission', 'movie', 1, {}, { movie: 1 });

      expect(second.items.map((item) => item.id)).toEqual(['tmm_954']);
      expect(second.nextCursor).toBeNull();
    });

    it('splits an all-kinds page evenly and drops kinds that run out from the cursor', async () => {
      const first = await service.search('mission', 'all', 8);

      expect(first.items.filter((item) => item.kind === 'movie')).toHaveLength(2);
      expect(first.nextCursor?.movie).toBeUndefined();
      expect(first.nextCursor?.show).toBeUndefined();
    });

    it('asks only the kinds a cursor names, sharing the page between them', async () => {
      app.http.calls.length = 0;

      const page = await service.search('essence', 'all', 4, {}, { album: 0 });

      expect(page.items.every((item) => item.kind === 'album')).toBe(true);
      expect(app.http.calls.every((call) => call.source === 'musicbrainz')).toBe(true);
    });

    it('caches each page apart', async () => {
      await service.search('mission', 'movie', 1);
      const second = await service.search('mission', 'movie', 1, {}, { movie: 1 });

      expect(second.cached).toBe(false);
      expect(second.items.map((item) => item.id)).toEqual(['tmm_954']);
    });

    it('reads the next TMDB page only when the window reaches past the first', async () => {
      app.http.calls.length = 0;
      await service.search('mission', 'movie', 1);

      expect(app.http.calls.filter((call) => new URL(call.url).pathname === '/3/search/movie')).toHaveLength(1);
    });
  });
});
