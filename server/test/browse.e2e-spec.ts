import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { configureApp } from '../src/bootstrap.js';
import {
  ARTIST_TEMS,
  ARTIST_WIZKID,
  DEEZER_WIZKID_PICTURE,
  REC_GHETTO_LOVE,
  REC_TRUE_LOVE,
  RG_ESSENCE_SINGLE,
  RG_LIVE,
  RG_MORE_LOVE,
} from './browse-fixtures.js';
import { REC_ESSENCE, RG_MADE_IN_LAGOS } from './fixtures.js';
import { createTestModule, type TestApp } from './testing-module.js';

describe('Browse API (e2e)', () => {
  let test: TestApp;
  let app: INestApplication;

  const get = (path: string, query: Record<string, string> = {}): request.Test =>
    request(app.getHttpServer()).get(`/api/v1/catalog/${path}`).query(query);

  beforeEach(async () => {
    test = await createTestModule();
    app = test.module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('title pages', () => {
    it('opens a film with its director first, then the cast in billing order, each with a person id', async () => {
      const response = await get('items/tmm_27205').expect(200);

      expect(response.body.error).toBeNull();
      expect(response.body.data.item).toEqual(
        expect.objectContaining({
          id: 'tmm_27205',
          title: 'Inception',
          creator: 'Christopher Nolan',
          detail: '2h 28m',
        }),
      );
      expect(response.body.data.people).toEqual([
        { id: 'tmp_525', name: 'Christopher Nolan', role: 'director' },
        { id: 'tmp_6193', name: 'Leonardo DiCaprio', role: 'cast', character: 'Dom Cobb' },
        { id: 'tmp_24045', name: 'Joseph Gordon-Levitt', role: 'cast', character: 'Arthur' },
      ]);
      expect(response.body.meta).toEqual(expect.objectContaining({ cached: false, source: 'tmdb' }));
      expect(response.headers['x-cache']).toBe('MISS');
    });

    it('opens a show with its creators and cast', async () => {
      const response = await get('items/tmt_1399').expect(200);

      expect(
        response.body.data.people.map((person: { id: string; role: string }) => `${person.role}:${person.id}`),
      ).toEqual(['creator:tmp_9813', 'creator:tmp_228068', 'cast:tmp_22970']);
    });

    it('keeps X-rated films out', async () => {
      const response = await get('items/tmm_777001').expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('answers a repeat from the cache', async () => {
      await get('items/tmm_27205').expect(200);

      const calls = test.http.calls.length;
      const response = await get('items/tmm_27205').expect(200);

      expect(test.http.calls.length).toBe(calls);
      expect(response.headers['x-cache']).toBe('HIT');
    });

    it('opens an album with the tracklist of its first official edition, every disc in order', async () => {
      const response = await get(`items/mba_${RG_MADE_IN_LAGOS}`).expect(200);

      expect(response.body.data.item).toEqual(
        expect.objectContaining({
          id: `mba_${RG_MADE_IN_LAGOS}`,
          title: 'Made in Lagos',
          creator: 'Wizkid',
          year: 2020,
          country: 'NG',
          detail: '3 tracks',
        }),
      );
      expect(response.body.data.people).toEqual([{ id: `mbr_${ARTIST_WIZKID}`, name: 'Wizkid', role: 'artist' }]);
      expect(response.body.data.tracks.map((track: { id: string }) => track.id)).toEqual([
        `mbt_${REC_TRUE_LOVE}`,
        `mbt_${REC_ESSENCE}`,
        `mbt_${REC_GHETTO_LOVE}`,
      ]);
      expect(response.body.data.tracks[1]).toEqual(
        expect.objectContaining({
          kind: 'track',
          title: 'Essence',
          creator: 'Wizkid feat. Tems',
          detail: '4:08',
          album: 'Made in Lagos',
        }),
      );
    });

    it('opens a track with its artists and the album it is on', async () => {
      const response = await get(`items/mbt_${REC_ESSENCE}`).expect(200);

      expect(response.body.data.people).toEqual([
        { id: `mbr_${ARTIST_WIZKID}`, name: 'Wizkid', role: 'artist' },
        { id: `mbr_${ARTIST_TEMS}`, name: 'Tems', role: 'artist' },
      ]);
      expect(response.body.data.album).toEqual({ id: `mba_${RG_MADE_IN_LAGOS}`, title: 'Made in Lagos' });
    });

    it('finds an album on iTunes when MusicBrainz is down, from the title and artist the app sends', async () => {
      test.http.musicBrainzDown = true;

      const response = await get(`items/mba_${RG_MADE_IN_LAGOS}`, { title: 'Made in Lagos', creator: 'Wizkid' }).expect(
        200,
      );

      expect(response.body.meta.source).toBe('itunes');
      expect(response.body.data.item.id).toBe('ita_1440833098');
      expect(response.body.data.tracks.map((track: { title: string }) => track.title)).toEqual([
        'Ginger Me',
        'Reckless',
        'Essence (feat. Tems)',
      ]);
      expect(response.body.data.people).toEqual([{ id: 'itr_464296', name: 'Wizkid', role: 'artist' }]);
    });

    it('says the source is down when MusicBrainz fails and nothing says what the album is', async () => {
      test.http.musicBrainzDown = true;

      const response = await get(`items/mba_${RG_MADE_IN_LAGOS}`).expect(502);

      expect(response.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
    });

    it('opens an iTunes track with its album', async () => {
      const response = await get('items/itt_1440833265').expect(200);

      expect(response.body.data.album).toEqual({ id: 'ita_1440833098', title: 'Made in Lagos' });
      expect(response.body.data.people).toEqual([
        { id: 'itr_464296', name: 'Wizkid', role: 'artist' },
        { id: 'itr_1446357228', name: 'Tems', role: 'artist' },
      ]);
    });

    it('credits every artist an iTunes track names, each with their own id', async () => {
      const response = await get('items/itt_1440833300').expect(200);

      // "Nobody Known" has no iTunes artist, so it is left out.
      expect(response.body.data.people).toEqual([
        { id: 'itr_464296', name: 'Wizkid', role: 'artist' },
        { id: 'itr_470227', name: 'Burna Boy', role: 'artist' },
        { id: 'itr_1446357228', name: 'Tems', role: 'artist' },
      ]);
    });

    it('keeps a duo named with an ampersand as one artist', async () => {
      const response = await get('items/itt_1440833400').expect(200);

      expect(response.body.data.people).toEqual([{ id: 'itr_7710', name: 'Simon & Garfunkel', role: 'artist' }]);
    });

    it('is a 404 for an id no source knows, and for one that is not a catalog id', async () => {
      await get('items/mba_00000000-0000-4000-8000-000000000000').expect(404);
      await get('items/xyz_1').expect(404);
      await get('items/tmm_abc').expect(404);
    });
  });

  describe('person pages', () => {
    it('lists acting and crew credits apart, most popular first, without X-rated titles, talk shows, appearances as themselves or undated ones', async () => {
      const response = await get('people/tmp_6193').expect(200);
      const { person, acting, crew } = response.body.data;

      expect(person).toEqual({
        id: 'tmp_6193',
        name: 'Leonardo DiCaprio',
        department: 'Acting',
        imageUrl: 'https://image.tmdb.org/t/p/w342/leo.jpg',
        born: 1974,
        birthplace: 'Los Angeles, California, USA',
      });
      expect(acting.map((credit: { item: { id: string }; role: string }) => [credit.item.id, credit.role])).toEqual([
        ['tmm_597', 'as Jack Dawson'],
        ['tmm_27205', 'as Dom Cobb'],
        ['tmt_4000', 'as Luke Brower, as Luke'],
      ]);
      expect(acting[2].item).toEqual(
        expect.objectContaining({ kind: 'show', title: 'Growing Pains', year: 1985, country: 'US' }),
      );
      expect(crew).toEqual([
        expect.objectContaining({
          role: 'Producer, Executive Producer',
          item: expect.objectContaining({ id: 'tmm_64690' }),
        }),
      ]);
    });

    it('keeps adult performers out', async () => {
      await get('people/tmp_777').expect(404);
    });

    it('is a 404 for an id that is not a person id', async () => {
      await get('people/tmm_27205').expect(404);
    });
  });

  describe('artist pages', () => {
    it('lists albums, EPs and singles newest first, without compilations or undated releases', async () => {
      const response = await get(`artists/mbr_${ARTIST_WIZKID}`).expect(200);
      const { artist, albums, eps, singles } = response.body.data;

      expect(artist).toEqual({
        id: `mbr_${ARTIST_WIZKID}`,
        name: 'Wizkid',
        type: 'Person',
        country: 'NG',
        since: 2009,
        genres: ['Afrobeats', 'Afropop'],
        imageUrl: DEEZER_WIZKID_PICTURE,
      });
      expect(albums.map((album: { id: string; detail: string }) => [album.id, album.detail])).toEqual([
        [`mba_${RG_MORE_LOVE}`, ''],
        [`mba_${RG_MADE_IN_LAGOS}`, ''],
        [`mba_${RG_LIVE}`, 'Live'],
      ]);
      expect(eps).toEqual([]);
      expect(singles.map((single: { id: string }) => single.id)).toEqual([`mba_${RG_ESSENCE_SINGLE}`]);
      expect(response.body.meta.source).toBe('musicbrainz');
    });

    it('still answers without a photo when Deezer is down', async () => {
      test.http.deezerDown = true;

      const response = await get(`artists/mbr_${ARTIST_WIZKID}`).expect(200);

      expect(response.body.data.artist.imageUrl).toBeUndefined();
    });

    it('falls back to the iTunes discography by name when MusicBrainz is down', async () => {
      test.http.musicBrainzDown = true;

      const response = await get(`artists/mbr_${ARTIST_WIZKID}`, { name: 'Wizkid' }).expect(200);
      const { artist, albums, eps, singles } = response.body.data;

      expect(response.body.meta.source).toBe('itunes');
      expect(artist.id).toBe('itr_464296');
      // The clean and explicit versions of one album show once.
      expect(albums.map((album: { title: string }) => album.title)).toEqual(['Made in Lagos']);
      expect(eps.map((ep: { title: string }) => ep.title)).toEqual(['Soundman, Vol. 1']);
      // A one-track release with no suffix is a single too.
      expect(singles.map((single: { title: string }) => single.title)).toEqual([
        'Essence (feat. Tems)',
        'The Way (feat. Wizkid)',
      ]);
    });

    it('is a 404 for an artist id that is not one', async () => {
      await get('artists/mbr_nope').expect(404);
      await get('artists/tmp_6193').expect(404);
    });
  });
});
