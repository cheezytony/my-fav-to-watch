import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/bootstrap.js';
import { MediaItemEntity } from '../src/media/media-item.entity.js';
import { resetDatabase, TEST_DATABASE_URL } from './database.js';
import { ARTIST_WIZKID, REC_GHETTO_LOVE, REC_TRUE_LOVE, RG_ESSENCE_SINGLE, RG_MORE_LOVE } from './browse-fixtures.js';
import { REC_ESSENCE, RG_MADE_IN_LAGOS } from './fixtures.js';
import { TestPasskey } from './passkey-authenticator.js';
import { createTestModule } from './testing-module.js';

const describeWithDatabase = TEST_DATABASE_URL ? describe : describe.skip;

type Session = { token: string; refreshToken: string; user: { id: string; handle: string; hasAccount: boolean } };

type TokenRow = { session_id: string; session_ends_at: Date | null; expires_at: Date };

describeWithDatabase('Accounts, libraries, playlists and invites (e2e)', () => {
  let app: INestApplication;
  const api = (): ReturnType<typeof request> => request(app.getHttpServer());
  const auth = (session: Session): { Authorization: string } => ({ Authorization: `Bearer ${session.token}` });
  const sql = <Row = unknown>(query: string, params: unknown[] = []): Promise<Row[]> =>
    app.get(DataSource).query(query, params);

  /** The stored row of a refresh token, found by the hash the server keeps. */
  const tokenRow = async (refreshToken: string): Promise<TokenRow> => {
    const [row] = await sql<TokenRow>(
      `SELECT session_id, session_ends_at, expires_at FROM refresh_tokens WHERE token_hash = encode(sha256($1::bytea), 'hex')`,
      [refreshToken],
    );

    return row;
  };

  const register = async (handle: string, extra: Record<string, unknown> = {}): Promise<Session> => {
    const response = await api()
      .post('/api/v1/auth/register')
      .send({ name: `${handle} Test`, handle, favoriteGenres: ['Action'], starterItemIds: ['tmm_954'], ...extra })
      .expect(201);

    return response.body.data as Session;
  };

  /** Saves `count` made-up films, as if a search had shown them, and gives back their ids. */
  const seedTitles = async (prefix: string, count: number): Promise<string[]> => {
    const ids = Array.from({ length: count }, (_, index) => `tmm_${prefix}${index}`);

    await app
      .get(DataSource)
      .getRepository(MediaItemEntity)
      .insert(
        ids.map((id, index) => ({
          id,
          kind: 'movie',
          title: `Bulk film ${index}`,
          creator: 'Someone',
          cast: null,
          album: null,
          year: 2000,
          genres: ['Drama'],
          country: 'NG',
          detail: '',
          imageUrl: null,
          source: 'tmdb',
        })),
      );

    return ids;
  };

  beforeAll(async () => {
    await resetDatabase();

    const test = await createTestModule({ accounts: true });

    app = test.module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('sign-up and sign-in', () => {
    it('makes a device-only account with the starter titles and a welcome note', async () => {
      const ada = await register('ada');

      expect(ada.user).toEqual(expect.objectContaining({ handle: 'ada', hasAccount: false }));
      expect(ada.user).not.toHaveProperty('passwordHash');

      const library = await api().get('/api/v1/library').set(auth(ada)).expect(200);

      expect(library.body.data.map((entry: { item: { id: string } }) => entry.item.id)).toEqual(['tmm_954']);
      expect(library.body.meta).toEqual(expect.objectContaining({ page: 1, total: 1 }));

      const notes = await api().get('/api/v1/notifications').set(auth(ada)).expect(200);

      expect(notes.body.data).toHaveLength(1);
    });

    it('says whether a handle is free before sign-up', async () => {
      const taken = await api().get('/api/v1/auth/handle-available').query({ handle: ' ADA ' }).expect(200);

      expect(taken.body.data).toEqual({ handle: 'ada', available: false });

      const free = await api().get('/api/v1/auth/handle-available').query({ handle: 'grace_h' }).expect(200);

      expect(free.body.data).toEqual({ handle: 'grace_h', available: true });

      const invalid = await api().get('/api/v1/auth/handle-available').query({ handle: 'no spaces!' }).expect(400);

      expect(invalid.body.error.details).toEqual(expect.objectContaining({ handle: expect.any(String) }));
    });

    it('keeps every favourite genre, however many are picked', async () => {
      const genres = Array.from({ length: 20 }, (_, index) => `Genre ${index + 1}`);
      const many = await register('many_genres', { favoriteGenres: genres });
      const me = await api().get('/api/v1/me').set(auth(many)).expect(200);

      expect(me.body.data.favoriteGenres).toEqual(genres);
    });

    it('refuses a taken handle', async () => {
      const response = await api().post('/api/v1/auth/register').send({ name: 'Other', handle: 'ADA' }).expect(409);

      expect(response.body.error).toEqual(expect.objectContaining({ code: 'HANDLE_TAKEN' }));
    });

    it('explains bad fields field by field', async () => {
      const response = await api().post('/api/v1/auth/register').send({ name: '', handle: 'no spaces!' }).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      expect(response.body.error.details).toEqual(
        expect.objectContaining({ name: expect.any(String), handle: expect.any(String) }),
      );
    });

    it('signs up with email and password, then signs in with them', async () => {
      const bea = await register('bea', { email: 'Bea@Example.com', password: 'correct horse battery' });

      expect(bea.user.hasAccount).toBe(true);

      const login = await api()
        .post('/api/v1/auth/login')
        .send({ email: 'bea@example.com', password: 'correct horse battery' })
        .expect(200);

      expect(login.body.data.user.id).toBe(bea.user.id);

      const wrong = await api()
        .post('/api/v1/auth/login')
        .send({ email: 'bea@example.com', password: 'wrong password' })
        .expect(401);

      expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('turns a device-only account into a full one', async () => {
      const cal = await register('cal');

      const made = await api()
        .post('/api/v1/me/account')
        .set(auth(cal))
        .send({ email: 'cal@example.com', password: 'another good one' })
        .expect(200);

      expect(made.body.data).toEqual(expect.objectContaining({ hasAccount: true, email: 'cal@example.com' }));

      const again = await api()
        .post('/api/v1/me/account')
        .set(auth(cal))
        .send({ email: 'cal2@example.com', password: 'another good one' })
        .expect(409);

      expect(again.body.error.code).toBe('ACCOUNT_EXISTS');

      const taken = await register('dee');

      await api()
        .post('/api/v1/me/account')
        .set(auth(taken))
        .send({ email: 'CAL@example.com', password: 'another good one' })
        .expect(409)
        .expect((response) => expect(response.body.error.code).toBe('EMAIL_TAKEN'));
    });

    it('rotates refresh tokens and ends every session when an old one is reused later', async () => {
      const eve = await register('eve');
      const laptop = await register('eve2');

      const first = await api().post('/api/v1/auth/refresh').send({ refreshToken: eve.refreshToken }).expect(200);

      expect(first.body.data.refreshToken).not.toBe(eve.refreshToken);

      // A copy turning up after the grace: the token was swapped a minute ago.
      await sql(
        `UPDATE refresh_tokens SET rotated_at = now() - interval '1 minute' WHERE rotated_at IS NOT NULL AND user_id = $1`,
        [eve.user.id],
      );

      await api().post('/api/v1/auth/refresh').send({ refreshToken: eve.refreshToken }).expect(401);
      await api().post('/api/v1/auth/refresh').send({ refreshToken: first.body.data.refreshToken }).expect(401);
      // Someone else's sign-in is untouched.
      await api().post('/api/v1/auth/refresh').send({ refreshToken: laptop.refreshToken }).expect(200);
    });

    it('keeps the sign-in when two tabs refresh with the same token at once', async () => {
      const tab = await register('tabs');

      const [tabA, tabB] = await Promise.all([
        api().post('/api/v1/auth/refresh').send({ refreshToken: tab.refreshToken }),
        api().post('/api/v1/auth/refresh').send({ refreshToken: tab.refreshToken }),
      ]);

      expect([tabA.status, tabB.status]).toEqual([200, 200]);
      expect(tabA.body.data.refreshToken).not.toBe(tabB.body.data.refreshToken);

      // A device that never got the answer can still use its old token moments later.
      const retried = await api().post('/api/v1/auth/refresh').send({ refreshToken: tab.refreshToken }).expect(200);

      for (const next of [tabA.body.data.refreshToken, tabB.body.data.refreshToken, retried.body.data.refreshToken]) {
        await api().post('/api/v1/auth/refresh').send({ refreshToken: next }).expect(200);
      }
    });

    it('ends a sign-in with email and password 30 days after it started, however often it refreshes', async () => {
      await register('cap30', { email: 'cap30@example.com', password: 'thirty days please' });

      const login = await api()
        .post('/api/v1/auth/login')
        .send({ email: 'cap30@example.com', password: 'thirty days please' })
        .expect(200);
      const started = await tokenRow(login.body.data.refreshToken);
      const endsAt = started.session_ends_at?.getTime() ?? 0;
      const days = (endsAt - Date.now()) / 86_400_000;

      expect(days).toBeGreaterThan(29.99);
      expect(days).toBeLessThanOrEqual(30);
      expect(started.expires_at.getTime()).toBe(endsAt);

      const refreshed = await api()
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: login.body.data.refreshToken })
        .expect(200);
      const next = await tokenRow(refreshed.body.data.refreshToken);

      expect(next.session_id).toBe(started.session_id);
      expect(next.expires_at.getTime()).toBe(endsAt);

      // Day 30 arrives.
      await sql(`UPDATE refresh_tokens SET expires_at = now() - interval '1 second' WHERE session_id = $1`, [
        started.session_id,
      ]);

      const ended = await api()
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: refreshed.body.data.refreshToken })
        .expect(401);

      expect(ended.body.error.code).toBe('SESSION_ENDED');
    });

    it('keeps a profile that lives on one device signed in while it is used, and starts the 30 days once it gets an account', async () => {
      const solo = await register('solo');
      expect((await tokenRow(solo.refreshToken)).session_ends_at).toBeNull();

      await api()
        .post('/api/v1/me/account')
        .set(auth(solo))
        .send({ email: 'solo@example.com', password: 'now with an account' })
        .expect(200);

      const refreshed = await api().post('/api/v1/auth/refresh').send({ refreshToken: solo.refreshToken }).expect(200);
      expect((await tokenRow(refreshed.body.data.refreshToken)).session_ends_at).not.toBeNull();
    });

    it('refuses requests without a valid token', async () => {
      await api().get('/api/v1/me').expect(401);
      await api().get('/api/v1/me').set({ Authorization: 'Bearer nonsense' }).expect(401);
    });

    it('signs out by ending every token of that sign-in, and only that one', async () => {
      const fay = await register('fay');
      const otherDevice = await api()
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: (await register('fay2')).refreshToken })
        .expect(200);
      const [tabA, tabB] = await Promise.all([
        api().post('/api/v1/auth/refresh').send({ refreshToken: fay.refreshToken }),
        api().post('/api/v1/auth/refresh').send({ refreshToken: fay.refreshToken }),
      ]);

      await api().post('/api/v1/auth/logout').send({ refreshToken: tabA.body.data.refreshToken }).expect(200);
      await api().post('/api/v1/auth/refresh').send({ refreshToken: tabB.body.data.refreshToken }).expect(401);
      await api().post('/api/v1/auth/refresh').send({ refreshToken: fay.refreshToken }).expect(401);
      await api().post('/api/v1/auth/refresh').send({ refreshToken: otherDevice.body.data.refreshToken }).expect(200);
    });
  });

  describe('library', () => {
    it('starts new titles as unwatched when the add gives no status', async () => {
      const wes = await register('wes', { starterItemIds: [] });
      const one = await api().post('/api/v1/library').set(auth(wes)).send({ itemId: 'tmm_954' }).expect(201);

      expect(one.body.data.status).toBe('unwatched');

      const many = await api()
        .post('/api/v1/library/batch')
        .set(auth(wes))
        .send({ itemIds: ['mbr_made-in-lagos', 'tmm_56292'] })
        .expect(201);

      expect((many.body.data.added as { status: string }[]).map((entry) => entry.status)).toEqual([
        'unwatched',
        'unwatched',
      ]);
    });

    it('adds, changes and removes entries, and only known titles', async () => {
      const gus = await register('gus', { starterItemIds: [] });

      await api().post('/api/v1/library').set(auth(gus)).send({ itemId: 'tmm_unknown' }).expect(404);

      const added = await api()
        .post('/api/v1/library')
        .set(auth(gus))
        .send({ itemId: 'mbr_made-in-lagos', status: 'on-repeat', rating: 5 })
        .expect(201);

      expect(added.body.data).toEqual(
        expect.objectContaining({
          status: 'on-repeat',
          rating: 5,
          item: expect.objectContaining({ title: 'Made in Lagos', motif: expect.any(Number) }),
        }),
      );

      await api().post('/api/v1/library').set(auth(gus)).send({ itemId: 'mbr_made-in-lagos' }).expect(409);

      const id = added.body.data.id as string;

      await api()
        .patch(`/api/v1/library/${id}`)
        .set(auth(gus))
        .send({ rating: 3 })
        .expect(200)
        .expect((response) => expect(response.body.data.rating).toBe(3));

      const other = await register('hal');

      await api().get(`/api/v1/library/${id}`).set(auth(other)).expect(404);
      await api().delete(`/api/v1/library/${id}`).set(auth(gus)).expect(200);
      await api().get(`/api/v1/library/${id}`).set(auth(gus)).expect(404);
      await api().get('/api/v1/library/not-a-uuid').set(auth(gus)).expect(404);
    });

    it('marks an entry unwatched and watched again, keeping its rating and note', async () => {
      const una = await register('una', { starterItemIds: [] });
      const added = await api()
        .post('/api/v1/library')
        .set(auth(una))
        .send({ itemId: 'tmm_954', status: 'on-repeat', rating: 4, note: 'The vault scene' })
        .expect(201);
      const id = added.body.data.id as string;

      await api()
        .patch(`/api/v1/library/${id}`)
        .set(auth(una))
        .send({ status: 'unwatched' })
        .expect(200)
        .expect((response) =>
          expect(response.body.data).toEqual(
            expect.objectContaining({ status: 'unwatched', rating: 4, note: 'The vault scene' }),
          ),
        );

      const library = await api().get('/api/v1/library').set(auth(una)).expect(200);

      expect(library.body.data).toEqual([expect.objectContaining({ id, status: 'unwatched' })]);

      await api()
        .patch(`/api/v1/library/${id}`)
        .set(auth(una))
        .send({ status: 'finished' })
        .expect(200)
        .expect((response) => expect(response.body.data.status).toBe('finished'));

      await api().patch(`/api/v1/library/${id}`).set(auth(una)).send({ status: 'forgotten' }).expect(400);
    });

    it('adds up to 100 titles at once and says what happened to each', async () => {
      const vic = await register('vic', { starterItemIds: [] });
      const bulk = await seedTitles('9100', 98);

      await api().post('/api/v1/library').set(auth(vic)).send({ itemId: 'mbr_made-in-lagos' }).expect(201);

      const picks = [...bulk, 'mbr_made-in-lagos', 'tmm_unknown'];
      const response = await api()
        .post('/api/v1/library/batch')
        .set(auth(vic))
        .send({ itemIds: picks, status: 'in-progress', rating: 4, note: 'Weekend plan', isPublic: false })
        .expect(201);
      const result = response.body.data as {
        added: { item: { id: string }; status: string; rating: number; note: string; isPublic: boolean }[];
        alreadyIds: string[];
        failed: { itemId: string; code: string }[];
      };

      expect(result.added.map((entry) => entry.item.id)).toEqual(bulk);
      expect(result.added[0]).toEqual(
        expect.objectContaining({ status: 'in-progress', rating: 4, note: 'Weekend plan', isPublic: false }),
      );
      expect(result.alreadyIds).toEqual(['mbr_made-in-lagos']);
      expect(result.failed).toEqual([expect.objectContaining({ itemId: 'tmm_unknown', code: 'UNKNOWN_TITLE' })]);

      // The library lists them newest first in pick order, with no title on two pages or missing.
      const first = await api().get('/api/v1/library?pageSize=50&page=1').set(auth(vic)).expect(200);
      const second = await api().get('/api/v1/library?pageSize=50&page=2').set(auth(vic)).expect(200);
      const listed = [...first.body.data, ...second.body.data].map((entry: { item: { id: string } }) => entry.item.id);

      expect(listed).toEqual([...[...bulk].reverse(), 'mbr_made-in-lagos']);

      const again = await api().post('/api/v1/library/batch').set(auth(vic)).send({ itemIds: bulk }).expect(201);

      expect(again.body.data).toEqual({ added: [], alreadyIds: bulk, failed: [] });

      await api()
        .post('/api/v1/library/batch')
        .set(auth(vic))
        .send({ itemIds: [...bulk, 'tmm_954', 'tmm_56292', 'tmm_extra'] })
        .expect(400);
      await api().post('/api/v1/library/batch').set(auth(vic)).send({ itemIds: [] }).expect(400);
    });

    it('counts every title in the library by kind, past the first page and without removed ones', async () => {
      const tally = await register('tally', { starterItemIds: [] });
      const films = await seedTitles('9700', 100);

      await api().post('/api/v1/library/batch').set(auth(tally)).send({ itemIds: films }).expect(201);
      await api()
        .post('/api/v1/library/batch')
        .set(auth(tally))
        .send({ itemIds: ['tmm_954', 'mbr_made-in-lagos'] })
        .expect(201);

      const stats = async (): Promise<Record<string, number>> =>
        (await api().get('/api/v1/library/stats').set(auth(tally)).expect(200)).body.data;

      expect(await stats()).toEqual({ movie: 101, show: 0, album: 1, track: 0, anime: 0 });

      const page = await api().get('/api/v1/library?pageSize=100').set(auth(tally)).expect(200);
      const gone = page.body.data
        .filter((entry: { item: { kind: string } }) => entry.item.kind === 'movie')
        .slice(0, 2)
        .map((entry: { id: string }) => entry.id);

      await api().post('/api/v1/library/batch/remove').set(auth(tally)).send({ ids: gone }).expect(200);
      expect(await stats()).toEqual({ movie: 99, show: 0, album: 1, track: 0, anime: 0 });

      await api().post('/api/v1/library/batch/restore').set(auth(tally)).send({ ids: gone }).expect(200);
      expect(await stats()).toEqual({ movie: 101, show: 0, album: 1, track: 0, anime: 0 });

      // The profile counts the whole library too: everything for its owner, public titles for others.
      await api().patch(`/api/v1/library/${gone[0]}`).set(auth(tally)).send({ isPublic: false }).expect(200);

      const own = await api().get('/api/v1/users/tally').set(auth(tally)).expect(200);
      const visitor = await api().get('/api/v1/users/tally').expect(200);

      expect(own.body.data.stats).toEqual({ movie: 101, show: 0, album: 1, track: 0, anime: 0 });
      expect(visitor.body.data.stats).toEqual({ movie: 100, show: 0, album: 1, track: 0, anime: 0 });
      await api().get('/api/v1/library/stats').expect(401);
    });

    it('sorts and filters the library by several things at once', async () => {
      const sorter = await register('sorter', { starterItemIds: [] });

      const add = async (itemId: string, fields: Record<string, unknown>): Promise<void> => {
        await api()
          .post('/api/v1/library')
          .set(auth(sorter))
          .send({ itemId, ...fields })
          .expect(201);
      };

      await add('tmm_954', { rating: 3, status: 'finished' });
      await add('mbr_made-in-lagos', { rating: 0, status: 'on-repeat' });
      await add('tmm_56292', { rating: 5, status: 'unwatched' });

      const ids = async (query: string): Promise<string[]> => {
        const response = await api().get(`/api/v1/library?${query}`).set(auth(sorter)).expect(200);

        return response.body.data.map((entry: { item: { id: string } }) => entry.item.id);
      };

      expect(await ids('')).toEqual(['tmm_56292', 'mbr_made-in-lagos', 'tmm_954']);
      expect(await ids('sort=added&order=asc')).toEqual(['tmm_954', 'mbr_made-in-lagos', 'tmm_56292']);
      // Not rated goes last whichever way ratings run.
      expect(await ids('sort=rating')).toEqual(['tmm_56292', 'tmm_954', 'mbr_made-in-lagos']);
      expect(await ids('sort=rating&order=asc')).toEqual(['tmm_954', 'tmm_56292', 'mbr_made-in-lagos']);
      expect(await ids('sort=title')).toEqual(['mbr_made-in-lagos', 'tmm_954', 'tmm_56292']);
      expect(await ids('sort=year')).toEqual(['mbr_made-in-lagos', 'tmm_56292', 'tmm_954']);

      expect(await ids('kind=movie')).toEqual(['tmm_56292', 'tmm_954']);
      expect(await ids('kind=all')).toHaveLength(3);
      expect(await ids('kind=movie,album&status=finished,on-repeat')).toEqual(['mbr_made-in-lagos', 'tmm_954']);
      expect(await ids('rating=0')).toEqual(['mbr_made-in-lagos']);
      expect(await ids('rating=3&rating=5&sort=year&order=asc')).toEqual(['tmm_954', 'tmm_56292']);
      expect(await ids('years=1990-1999,2020-')).toEqual(['mbr_made-in-lagos', 'tmm_954']);
      expect(await ids('years=-2015&genre=Action&country=us')).toEqual(['tmm_56292', 'tmm_954']);
      expect(await ids('country=NG&kind=movie')).toEqual([]);

      const page = await api().get('/api/v1/library?sort=title&pageSize=2&page=2').set(auth(sorter)).expect(200);

      expect(page.body.data.map((entry: { item: { id: string } }) => entry.item.id)).toEqual(['tmm_56292']);
      expect(page.body.meta).toEqual(
        expect.objectContaining({
          page: 2,
          total: 3,
          sort: 'title',
          order: 'asc',
          filters: {},
          facets: { genres: ['Action'], countries: ['NG', 'US'] },
        }),
      );

      const filtered = await api().get('/api/v1/library?genre=Action&rating=5,3').set(auth(sorter)).expect(200);

      expect(filtered.body.meta.filters).toEqual({ ratings: [3, 5], genres: ['Action'] });

      await api().get('/api/v1/library?sort=random').set(auth(sorter)).expect(400);
      await api().get('/api/v1/library?rating=6').set(auth(sorter)).expect(400);
      await api().get('/api/v1/library?status=lost').set(auth(sorter)).expect(400);
      await api().get('/api/v1/library?years=1700').set(auth(sorter)).expect(400);
      await api().get('/api/v1/library?country=Nigeria').set(auth(sorter)).expect(400);
    });

    it('searches the library by title, people, album and note, with accents folded', async () => {
      const finder = await register('finder', { starterItemIds: [] });
      const repository = app.get(DataSource).getRepository(MediaItemEntity);

      await repository.insert([
        {
          id: 'tmm_search1',
          kind: 'movie',
          title: 'Amélie',
          creator: 'Jean-Pierre Jeunet',
          cast: ['Audrey Tautou', 'Mathieu Kassovitz'],
          album: null,
          year: 2001,
          genres: ['Comedy'],
          country: 'FR',
          detail: '',
          imageUrl: null,
          source: 'tmdb',
        },
        {
          id: 'itt_search2',
          kind: 'track',
          title: 'Essence',
          creator: 'Wizkid',
          cast: null,
          album: 'Made in Lagos',
          year: 2020,
          genres: ['Afrobeats'],
          country: 'NG',
          detail: '',
          imageUrl: null,
          source: 'itunes',
        },
        {
          id: 'tmm_search3',
          kind: 'movie',
          title: '100% Wolf',
          creator: 'Alexs Stadermann',
          cast: null,
          album: null,
          year: 2020,
          genres: ['Animation'],
          country: 'AU',
          detail: '',
          imageUrl: null,
          source: 'tmdb',
        },
      ]);

      for (const [itemId, note] of [
        ['tmm_search1', ''],
        ['itt_search2', 'summer road trip'],
        ['tmm_search3', ''],
      ]) {
        await api().post('/api/v1/library').set(auth(finder)).send({ itemId, note }).expect(201);
      }

      const found = async (q: string, extra = ''): Promise<string[]> => {
        const response = await api()
          .get(`/api/v1/library?q=${encodeURIComponent(q)}${extra}`)
          .set(auth(finder))
          .expect(200);

        return response.body.data.map((entry: { item: { id: string } }) => entry.item.id);
      };

      expect(await found('amelie')).toEqual(['tmm_search1']);
      expect(await found('TAUTOU')).toEqual(['tmm_search1']);
      expect(await found('jeunet amélie')).toEqual(['tmm_search1']);
      expect(await found('lagos')).toEqual(['itt_search2']);
      expect(await found('road trip')).toEqual(['itt_search2']);
      expect(await found('wizkid trip')).toEqual(['itt_search2']);
      expect(await found('wizkid amelie')).toEqual([]);
      // % and _ are plain characters, not wildcards.
      expect(await found('100%')).toEqual(['tmm_search3']);
      expect(await found('%')).toEqual(['tmm_search3']);
      expect(await found('_')).toEqual([]);
      expect(await found('   ')).toHaveLength(3);
      expect(await found('2020', '&kind=movie')).toEqual([]);
      expect(await found('wolf', '&kind=movie')).toEqual(['tmm_search3']);

      const meta = await api().get('/api/v1/library?q=%20%20Lagos%20%20').set(auth(finder)).expect(200);

      expect(meta.body.meta).toEqual(expect.objectContaining({ q: 'Lagos', total: 1 }));
      await api()
        .get(`/api/v1/library?q=${'a'.repeat(101)}`)
        .set(auth(finder))
        .expect(400);
    });

    it('files anime under its own category, filters by it and counts it beside the kinds', async () => {
      const fan = await register('anime.fan', { starterItemIds: [] });

      await app
        .get(DataSource)
        .getRepository(MediaItemEntity)
        .insert([
          {
            id: 'tmm_anime1',
            kind: 'movie',
            title: 'Spirited Away',
            year: 2001,
            genres: ['Animation'],
            country: 'JP',
            anime: true,
            source: 'tmdb',
          },
          {
            id: 'tmt_anime2',
            kind: 'show',
            title: 'Frieren',
            year: 2023,
            genres: ['Animation'],
            anime: true,
            source: 'tmdb',
          },
          {
            id: 'tmm_plain3',
            kind: 'movie',
            title: 'Spirit',
            year: 2002,
            genres: ['Animation'],
            country: 'US',
            source: 'tmdb',
          },
        ]);

      for (const itemId of ['tmm_anime1', 'tmt_anime2', 'tmm_plain3', 'tmm_954']) {
        await api().post('/api/v1/library').set(auth(fan)).send({ itemId }).expect(201);
      }

      const ids = async (query: string): Promise<string[]> => {
        const response = await api().get(`/api/v1/library?sort=title&${query}`).set(auth(fan)).expect(200);

        return response.body.data.map((entry: { item: { id: string } }) => entry.item.id);
      };

      expect(await ids('kind=anime')).toEqual(['tmt_anime2', 'tmm_anime1']);
      // An anime film is still a movie, and picking both kinds passes either.
      expect(await ids('kind=movie')).toEqual(['tmm_954', 'tmm_plain3', 'tmm_anime1']);
      expect(await ids('kind=anime,show')).toEqual(['tmt_anime2', 'tmm_anime1']);
      expect(await ids('kind=anime&genre=Animation&country=JP')).toEqual(['tmm_anime1']);

      const page = await api().get('/api/v1/library?kind=anime').set(auth(fan)).expect(200);

      expect(page.body.meta.filters).toEqual({ kinds: ['anime'] });
      expect(page.body.data[0].item.anime).toBe(true);
      expect(
        (await api().get('/api/v1/library?kind=movie&sort=title').set(auth(fan))).body.data[0].item,
      ).not.toHaveProperty('anime');

      const stats = await api().get('/api/v1/library/stats').set(auth(fan)).expect(200);

      expect(stats.body.data).toEqual({ movie: 3, show: 1, anime: 2, album: 0, track: 0 });
      await api().get('/api/v1/library?kind=cartoon').set(auth(fan)).expect(400);
    });

    it('removes several entries and changes their status at once', async () => {
      const picker = await register('picker', { starterItemIds: [] });
      const other = await register('picker.other', { starterItemIds: [] });
      const titles = await seedTitles('9300', 4);
      const added = await api()
        .post('/api/v1/library/batch')
        .set(auth(picker))
        .send({ itemIds: titles, status: 'finished' })
        .expect(201);
      const entryIds: string[] = added.body.data.added.map((entry: { id: string }) => entry.id);
      const theirs = await api().post('/api/v1/library').set(auth(other)).send({ itemId: 'tmm_954' }).expect(201);
      const stranger = theirs.body.data.id as string;

      const marked = await api()
        .patch('/api/v1/library/batch')
        .set(auth(picker))
        .send({ ids: [entryIds[0], entryIds[1], stranger], status: 'unwatched' })
        .expect(200);

      expect(marked.body.data).toEqual({ ids: [entryIds[0], entryIds[1]], missingIds: [stranger] });

      const statuses = async (): Promise<Record<string, string>> => {
        const response = await api().get('/api/v1/library').set(auth(picker)).expect(200);

        return Object.fromEntries(
          response.body.data.map((entry: { id: string; status: string }) => [entry.id, entry.status]),
        );
      };

      expect(await statuses()).toEqual({
        [entryIds[0] as string]: 'unwatched',
        [entryIds[1] as string]: 'unwatched',
        [entryIds[2] as string]: 'finished',
        [entryIds[3] as string]: 'finished',
      });

      const removed = await api()
        .post('/api/v1/library/batch/remove')
        .set(auth(picker))
        .send({ ids: [entryIds[1], entryIds[2], entryIds[2], stranger] })
        .expect(200);

      expect(removed.body.data).toEqual({ ids: [entryIds[1], entryIds[2]], missingIds: [stranger] });
      expect(Object.keys(await statuses()).sort()).toEqual([entryIds[0], entryIds[3]].sort());
      // Someone else's entry is untouched.
      await api().get(`/api/v1/library/${stranger}`).set(auth(other)).expect(200);
      // A removed title can be added again.
      await api().post('/api/v1/library').set(auth(picker)).send({ itemId: titles[1] }).expect(201);

      await api().post('/api/v1/library/batch/remove').set(auth(picker)).send({ ids: [] }).expect(400);
      await api()
        .post('/api/v1/library/batch/remove')
        .set(auth(picker))
        .send({ ids: ['nope'] })
        .expect(400);
      await api()
        .patch('/api/v1/library/batch')
        .set(auth(picker))
        .send({ ids: [entryIds[0]], status: 'lost' })
        .expect(400);
      await api()
        .patch('/api/v1/library/batch')
        .set(auth(picker))
        .send({ ids: Array.from({ length: 101 }, () => entryIds[0]), status: 'finished' })
        .expect(400);
    });

    it('puts removed entries back as they were, unless the title was added again since', async () => {
      const keeper = await register('keeper', { starterItemIds: [] });
      const other = await register('keeper.other', { starterItemIds: [] });
      const titles = await seedTitles('9400', 3);
      const added = await api()
        .post('/api/v1/library/batch')
        .set(auth(keeper))
        .send({ itemIds: titles, status: 'finished', rating: 4, note: 'Loved it' })
        .expect(201);
      const entryIds: string[] = added.body.data.added.map((entry: { id: string }) => entry.id);
      const theirs = await api().post('/api/v1/library').set(auth(other)).send({ itemId: titles[0] }).expect(201);

      await api().post('/api/v1/library/batch/remove').set(auth(keeper)).send({ ids: entryIds }).expect(200);
      await api().delete(`/api/v1/library/${theirs.body.data.id}`).set(auth(other)).expect(200);
      // The third title goes back in by hand before the undo, so its old entry can't come back.
      await api().post('/api/v1/library').set(auth(keeper)).send({ itemId: titles[2] }).expect(201);

      const restored = await api()
        .post('/api/v1/library/batch/restore')
        .set(auth(keeper))
        .send({ ids: [...entryIds, theirs.body.data.id] })
        .expect(200);

      expect(restored.body.data).toEqual({
        ids: [entryIds[0], entryIds[1]],
        missingIds: [entryIds[2], theirs.body.data.id],
      });

      const back = await api().get(`/api/v1/library/${entryIds[0]}`).set(auth(keeper)).expect(200);

      expect(back.body.data).toEqual(expect.objectContaining({ status: 'finished', rating: 4, note: 'Loved it' }));
      // Someone else's removed entry stays removed.
      await api().get(`/api/v1/library/${theirs.body.data.id}`).set(auth(other)).expect(404);
      await api().post('/api/v1/library/batch/restore').set(auth(keeper)).send({ ids: [] }).expect(400);
    });
  });

  describe('playlists, groups and invite codes', () => {
    it('takes up to 100 titles in one add, ranked in the order picked', async () => {
      const owner = await register('bulk.owner');
      const bulk = await seedTitles('9200', 100);
      const created = await api()
        .post('/api/v1/playlists')
        .set(auth(owner))
        .send({ title: 'Everything', visibility: 'private' })
        .expect(201);
      const id = (created.body.data as { id: string }).id;
      const added = await api()
        .post(`/api/v1/playlists/${id}/items`)
        .set(auth(owner))
        .send({ itemIds: bulk })
        .expect(200);

      expect(added.body.data.items.map((item: { id: string }) => item.id)).toEqual(bulk);

      await api()
        .post(`/api/v1/playlists/${id}/items`)
        .set(auth(owner))
        .send({ itemIds: [...bulk, 'tmm_954'] })
        .expect(400);
    });

    it('gives each playlist title when it was added and the viewer’s own rating', async () => {
      const rater = await register('rater', { starterItemIds: [] });
      const guest = await register('rater.guest', { starterItemIds: [] });

      await api().post('/api/v1/library').set(auth(rater)).send({ itemId: 'tmm_954', rating: 4 }).expect(201);
      await api().post('/api/v1/library').set(auth(rater)).send({ itemId: 'tmm_56292', rating: 0 }).expect(201);

      const created = await api()
        .post('/api/v1/playlists')
        .set(auth(rater))
        .send({ title: 'Rated', visibility: 'public' })
        .expect(201);
      const id = (created.body.data as { id: string }).id;

      await api()
        .post(`/api/v1/playlists/${id}/items`)
        .set(auth(rater))
        .send({ itemIds: ['tmm_954', 'tmm_56292', 'mbr_made-in-lagos'] })
        .expect(200);

      const mine = await api().get(`/api/v1/playlists/${id}`).set(auth(rater)).expect(200);
      const details = mine.body.data.itemDetails as Record<string, { addedAt: string; myRating: number }>;

      expect(Object.keys(details).sort()).toEqual(['mbr_made-in-lagos', 'tmm_56292', 'tmm_954']);
      expect(details.tmm_954).toEqual({ addedAt: expect.any(String), myRating: 4 });
      expect(details.tmm_56292?.myRating).toBe(0);
      expect(details['mbr_made-in-lagos']?.myRating).toBe(0);
      expect(Number.isNaN(Date.parse(details.tmm_954?.addedAt ?? ''))).toBe(false);

      const listed = await api().get('/api/v1/playlists').set(auth(rater)).expect(200);

      expect(listed.body.data[0].itemDetails.tmm_954.myRating).toBe(4);

      const theirs = await api().get(`/api/v1/playlists/${id}`).set(auth(guest)).expect(200);

      expect(theirs.body.data.itemDetails.tmm_954.myRating).toBe(0);

      const anonymous = await api().get(`/api/v1/playlists/${id}`).expect(200);

      expect(anonymous.body.data.itemDetails.tmm_954.myRating).toBe(0);
    });

    it('ranks titles #1, #2, #3 and lets editors reorder them', async () => {
      const owner = await register('rank.owner');
      const stranger = await register('rank.stranger');
      const created = await api()
        .post('/api/v1/playlists')
        .set(auth(owner))
        .send({ title: 'Best of all time', visibility: 'public' })
        .expect(201);
      const id = (created.body.data as { id: string }).id;
      const ids = (response: { body: { data: { items: { id: string }[] } } }): string[] =>
        response.body.data.items.map((item) => item.id);
      const order = `/api/v1/playlists/${id}/items/order`;

      const added = await api()
        .post(`/api/v1/playlists/${id}/items`)
        .set(auth(owner))
        .send({ itemIds: ['tmm_954', 'tmm_56292', 'mbr_made-in-lagos'] })
        .expect(200);

      expect(ids(added)).toEqual(['tmm_954', 'tmm_56292', 'mbr_made-in-lagos']);

      // The web app sends a preflight before the PUT, so the browser has to be told PUT is allowed.
      await api()
        .options(order)
        .set('Origin', 'http://localhost:8081')
        .set('Access-Control-Request-Method', 'PUT')
        .expect(204)
        .expect((response) => expect(response.headers['access-control-allow-methods']).toContain('PUT'));

      const reordered = await api()
        .put(order)
        .set(auth(owner))
        .send({ itemIds: ['mbr_made-in-lagos', 'tmm_954', 'tmm_56292'] })
        .expect(200);

      expect(ids(reordered)).toEqual(['mbr_made-in-lagos', 'tmm_954', 'tmm_56292']);
      expect(ids(await api().get(`/api/v1/playlists/${id}`).set(auth(owner)).expect(200))).toEqual([
        'mbr_made-in-lagos',
        'tmm_954',
        'tmm_56292',
      ]);

      await api()
        .put(order)
        .set(auth(stranger))
        .send({ itemIds: ['tmm_954'] })
        .expect(403);
      await api()
        .put(order)
        .set(auth(owner))
        .send({ itemIds: ['tmm_954', 'tmm_56292'] })
        .expect(409)
        .expect((response) => expect(response.body.error.code).toBe('PLAYLIST_CHANGED'));
      await api()
        .put(order)
        .set(auth(owner))
        .send({ itemIds: ['tmm_954', 'tmm_954', 'tmm_56292'] })
        .expect(409);
      await api().put(order).set(auth(owner)).send({ itemIds: [] }).expect(400);

      await api().delete(`/api/v1/playlists/${id}/items/tmm_954`).set(auth(owner)).expect(200);

      const swapped = await api()
        .put(order)
        .set(auth(owner))
        .send({ itemIds: ['tmm_56292', 'mbr_made-in-lagos'] })
        .expect(200);

      expect(ids(swapped)).toEqual(['tmm_56292', 'mbr_made-in-lagos']);

      const readded = await api()
        .post(`/api/v1/playlists/${id}/items`)
        .set(auth(owner))
        .send({ itemIds: ['tmm_954'] })
        .expect(200);

      expect(ids(readded)).toEqual(['tmm_56292', 'mbr_made-in-lagos', 'tmm_954']);

      const remove = `/api/v1/playlists/${id}/items/remove`;

      await api()
        .post(remove)
        .set(auth(stranger))
        .send({ itemIds: ['tmm_954'] })
        .expect(403);
      await api().post(remove).set(auth(owner)).send({ itemIds: [] }).expect(400);

      const trimmed = await api()
        .post(remove)
        .set(auth(owner))
        .send({ itemIds: ['tmm_56292', 'tmm_954', 'tmm_not-there'] })
        .expect(200);

      expect(ids(trimmed)).toEqual(['mbr_made-in-lagos']);
      expect(trimmed.body.data.items[0]).toEqual(expect.objectContaining({ id: 'mbr_made-in-lagos' }));
    });

    it('shares a private playlist through its code', async () => {
      const owner = await register('ivy');
      const friend = await register('jay');

      const created = await api()
        .post('/api/v1/playlists')
        .set(auth(owner))
        .send({ title: 'Friday movies', visibility: 'private' })
        .expect(201);
      const playlist = created.body.data as { id: string; inviteCode: string };

      expect(playlist.inviteCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);

      await api().get(`/api/v1/playlists/${playlist.id}`).expect(403);
      await api().get(`/api/v1/playlists/${playlist.id}`).set(auth(friend)).expect(403);
      await api()
        .post(`/api/v1/playlists/${playlist.id}/items`)
        .set(auth(friend))
        .send({ itemIds: ['tmm_954'] })
        .expect(403);

      const code = playlist.inviteCode.toLowerCase().replace('-', ' ');
      const resolved = await api().post('/api/v1/invites/resolve').set(auth(friend)).send({ code }).expect(200);

      expect(resolved.body.data).toEqual({
        type: 'playlist',
        id: playlist.id,
        name: 'Friday movies',
        alreadyMember: false,
      });

      await api().post('/api/v1/invites/accept').set(auth(friend)).send({ code }).expect(200);
      await api().post('/api/v1/invites/accept').set(auth(friend)).send({ code }).expect(200);

      const ownerNotes = await api().get('/api/v1/notifications').set(auth(owner)).expect(200);

      expect(ownerNotes.body.data.filter((note: { title: string }) => note.title.includes('joined'))).toHaveLength(1);

      const joined = await api().get(`/api/v1/playlists/${playlist.id}`).set(auth(friend)).expect(200);

      expect(joined.body.data).toEqual(
        expect.objectContaining({ canEdit: false, editorIds: [joined.body.data.owner.id] }),
      );
      await api()
        .post(`/api/v1/playlists/${playlist.id}/items`)
        .set(auth(friend))
        .send({ itemIds: ['tmm_954'] })
        .expect(403);
      await api()
        .patch(`/api/v1/playlists/${playlist.id}/members/${friend.user.id}`)
        .set(auth(owner))
        .send({ canEdit: true })
        .expect(200);

      const withItems = await api()
        .post(`/api/v1/playlists/${playlist.id}/items`)
        .set(auth(friend))
        .send({ itemIds: ['tmm_56292', 'tmm_954', 'tmm_56292', 'nope'] })
        .expect(200);

      expect(withItems.body.data.items.map((item: { id: string }) => item.id)).toEqual(['tmm_56292', 'tmm_954']);
      expect(withItems.body.data.members).toHaveLength(2);

      await api()
        .patch(`/api/v1/playlists/${playlist.id}`)
        .set(auth(friend))
        .send({ visibility: 'public' })
        .expect(403);

      const reset = await api().post(`/api/v1/playlists/${playlist.id}/invite`).set(auth(owner)).expect(200);

      expect(reset.body.data.inviteCode).not.toBe(playlist.inviteCode);
      await api()
        .post('/api/v1/invites/resolve')
        .set(auth(friend))
        .send({ code })
        .expect(404)
        .expect((response) => expect(response.body.error.code).toBe('INVALID_CODE'));

      const friendList = await api().get('/api/v1/playlists').set(auth(friend)).expect(200);

      expect(friendList.body.data.map((row: { id: string }) => row.id)).toEqual([playlist.id]);

      await api().delete(`/api/v1/playlists/${playlist.id}`).set(auth(friend)).expect(200);
      await api()
        .get(`/api/v1/playlists/${playlist.id}`)
        .set(auth(owner))
        .expect(200)
        .expect((response) => expect(response.body.data.members).toHaveLength(1));
      await api().delete(`/api/v1/playlists/${playlist.id}`).set(auth(owner)).expect(200);
      await api().get(`/api/v1/playlists/${playlist.id}`).set(auth(owner)).expect(404);
    });

    it('lets the owner bring back a deleted playlist or group, with what it held', async () => {
      const owner = await register('undo.owner');
      const friend = await register('undo.friend');
      const titles = await seedTitles('9500', 2);
      const group = (await api().post('/api/v1/groups').set(auth(owner)).send({ name: 'Undo club' }).expect(201)).body
        .data as { id: string; inviteCode: string };
      const playlist = (
        await api()
          .post('/api/v1/playlists')
          .set(auth(owner))
          .send({ title: 'Undo list', groupId: group.id })
          .expect(201)
      ).body.data as { id: string; inviteCode: string };

      await api().post(`/api/v1/playlists/${playlist.id}/items`).set(auth(owner)).send({ itemIds: titles }).expect(200);
      await api().post('/api/v1/invites/accept').set(auth(friend)).send({ code: playlist.inviteCode }).expect(200);

      await api().delete(`/api/v1/playlists/${playlist.id}`).set(auth(owner)).expect(200);
      await api().get(`/api/v1/playlists/${playlist.id}`).set(auth(owner)).expect(404);
      await api().post(`/api/v1/playlists/${playlist.id}/restore`).set(auth(friend)).expect(403);

      const back = await api().post(`/api/v1/playlists/${playlist.id}/restore`).set(auth(owner)).expect(200);

      expect(back.body.data.items.map((item: { id: string }) => item.id)).toEqual(titles);
      expect(back.body.data.members).toHaveLength(2);
      // Bringing back one that isn't deleted changes nothing.
      await api().post(`/api/v1/playlists/${playlist.id}/restore`).set(auth(owner)).expect(200);

      await api().delete(`/api/v1/groups/${group.id}`).set(auth(owner)).expect(200);
      await api().get(`/api/v1/groups/${group.id}`).expect(404);
      await api().post(`/api/v1/groups/${group.id}/restore`).set(auth(friend)).send({}).expect(403);

      const groupBack = await api()
        .post(`/api/v1/groups/${group.id}/restore`)
        .set(auth(owner))
        .send({ playlistIds: [playlist.id] })
        .expect(200);

      expect(groupBack.body.data.playlists).toEqual([expect.objectContaining({ id: playlist.id })]);
      await api()
        .post(`/api/v1/groups/${group.id}/restore`)
        .set(auth(owner))
        .send({ playlistIds: ['nope'] })
        .expect(400);
    });

    it('lets group editors file playlists under the group', async () => {
      const owner = await register('kai');
      const friend = await register('lou');
      const group = (
        await api()
          .post('/api/v1/groups')
          .set(auth(owner))
          .send({ name: 'Afro circle', visibility: 'public' })
          .expect(201)
      ).body.data as { id: string; inviteCode: string };

      await api().post('/api/v1/playlists').set(auth(friend)).send({ title: 'Ours', groupId: group.id }).expect(403);
      await api().post('/api/v1/invites/accept').set(auth(friend)).send({ code: group.inviteCode }).expect(200);
      await api().post('/api/v1/playlists').set(auth(friend)).send({ title: 'Ours', groupId: group.id }).expect(403);
      await api()
        .patch(`/api/v1/groups/${group.id}/members/${friend.user.id}`)
        .set(auth(owner))
        .send({ canEdit: true })
        .expect(200);
      await api()
        .post('/api/v1/playlists')
        .set(auth(friend))
        .send({ title: 'Ours', groupId: group.id, visibility: 'public' })
        .expect(201);

      const seen = await api().get(`/api/v1/groups/${group.id}`).expect(200);

      expect(seen.body.data).toEqual(
        expect.objectContaining({ inviteCode: '', playlists: [expect.objectContaining({ title: 'Ours' })] }),
      );
      expect(seen.body.data.members).toHaveLength(2);

      await api().delete(`/api/v1/groups/${group.id}`).set(auth(owner)).expect(200);
      await api().get(`/api/v1/groups/${group.id}`).expect(404);

      const playlists = await api().get('/api/v1/playlists').set(auth(friend)).expect(200);

      expect(playlists.body.data[0]).toEqual(expect.objectContaining({ title: 'Ours', groupId: null }));
    });

    it('lets the owner choose who edits a playlist, and lets editors rename it', async () => {
      const owner = await register('ed.owner');
      const editor = await register('ed.editor');
      const viewer = await register('ed.viewer');
      const stranger = await register('ed.stranger');
      const created = (
        await api()
          .post('/api/v1/playlists')
          .set(auth(owner))
          .send({ title: 'Late night', visibility: 'private' })
          .expect(201)
      ).body.data as { id: string; inviteCode: string; canEdit: boolean; editorIds: string[] };
      const base = `/api/v1/playlists/${created.id}`;
      const member = (session: Session): string => `${base}/members/${session.user.id}`;

      expect(created.canEdit).toBe(true);
      expect(created.editorIds).toEqual([owner.user.id]);

      for (const session of [editor, viewer]) {
        await api().post('/api/v1/invites/accept').set(auth(session)).send({ code: created.inviteCode }).expect(200);
      }

      await api().patch(member(stranger)).set(auth(owner)).send({ canEdit: true }).expect(404);
      await api().patch(member(owner)).set(auth(owner)).send({ canEdit: false }).expect(409);
      await api().patch(member(viewer)).set(auth(viewer)).send({ canEdit: true }).expect(403);
      await api().patch(member(viewer)).set(auth(owner)).send({ canEdit: 'yes' }).expect(400);

      const granted = await api().patch(member(editor)).set(auth(owner)).send({ canEdit: true }).expect(200);

      expect(granted.body.data.editorIds).toEqual([owner.user.id, editor.user.id]);
      expect(granted.body.data.canEdit).toBe(true);

      // Granting twice changes nothing and sends no second note.
      await api().patch(member(editor)).set(auth(owner)).send({ canEdit: true }).expect(200);

      const notes = await api().get('/api/v1/notifications').set(auth(editor)).expect(200);

      expect(
        notes.body.data.filter((note: { title: string }) => note.title === 'You can edit Late night'),
      ).toHaveLength(1);

      const renamed = await api()
        .patch(base)
        .set(auth(editor))
        .send({ title: 'Late night picks', description: 'After 10pm only.' })
        .expect(200);

      expect(renamed.body.data).toEqual(
        expect.objectContaining({ title: 'Late night picks', description: 'After 10pm only.', visibility: 'private' }),
      );
      await api().patch(base).set(auth(editor)).send({ visibility: 'public' }).expect(403);
      await api().patch(base).set(auth(editor)).send({ title: '   ' }).expect(400);
      await api().patch(base).set(auth(viewer)).send({ title: 'Mine now' }).expect(403);
      await api()
        .post(`${base}/items`)
        .set(auth(editor))
        .send({ itemIds: ['tmm_954', 'tmm_56292'] })
        .expect(200);
      await api()
        .post(`${base}/items`)
        .set(auth(viewer))
        .send({ itemIds: ['mbr_made-in-lagos'] })
        .expect(403);
      await api().delete(`${base}/items/tmm_954`).set(auth(viewer)).expect(403);
      await api()
        .put(`${base}/items/order`)
        .set(auth(viewer))
        .send({ itemIds: ['tmm_56292', 'tmm_954'] })
        .expect(403);

      const seenByViewer = await api().get(base).set(auth(viewer)).expect(200);

      expect(seenByViewer.body.data.canEdit).toBe(false);
      expect(seenByViewer.body.data.items).toHaveLength(2);

      const revoked = await api().patch(member(editor)).set(auth(owner)).send({ canEdit: false }).expect(200);

      expect(revoked.body.data.editorIds).toEqual([owner.user.id]);
      await api().delete(`${base}/items/tmm_954`).set(auth(editor)).expect(403);
      await api().patch(base).set(auth(owner)).send({ visibility: 'public' }).expect(200);
    });

    it('lets the owner choose who edits a group, and lets editors rename it', async () => {
      const owner = await register('ged.owner');
      const editor = await register('ged.editor');
      const group = (
        await api()
          .post('/api/v1/groups')
          .set(auth(owner))
          .send({ name: 'Movie club', visibility: 'private' })
          .expect(201)
      ).body.data as { id: string; inviteCode: string; canEdit: boolean; editorIds: string[] };
      const base = `/api/v1/groups/${group.id}`;

      expect(group).toEqual(expect.objectContaining({ canEdit: true, editorIds: [owner.user.id] }));

      await api().post('/api/v1/invites/accept').set(auth(editor)).send({ code: group.inviteCode }).expect(200);
      await api().patch(base).set(auth(editor)).send({ name: 'Our club' }).expect(403);
      await api().patch(`${base}/members/${editor.user.id}`).set(auth(editor)).send({ canEdit: true }).expect(403);
      await api().patch(`${base}/members/${editor.user.id}`).set(auth(owner)).send({ canEdit: true }).expect(200);

      const renamed = await api()
        .patch(base)
        .set(auth(editor))
        .send({ name: 'Our club', description: 'Sundays.' })
        .expect(200);

      expect(renamed.body.data).toEqual(
        expect.objectContaining({ name: 'Our club', description: 'Sundays.', canEdit: true }),
      );
      await api().patch(base).set(auth(editor)).send({ visibility: 'public' }).expect(403);
      await api().patch(base).set(auth(owner)).send({ visibility: 'public', name: 'Our film club' }).expect(200);

      const notes = await api().get('/api/v1/notifications').set(auth(editor)).expect(200);

      expect(notes.body.data.some((note: { title: string }) => note.title === 'You can edit Movie club')).toBe(true);
    });
  });

  describe('people', () => {
    it('shows public profiles and hides private ones', async () => {
      const max = await register('max');

      await api().patch('/api/v1/me').set(auth(max)).send({ isProfilePublic: false }).expect(200);

      const self = await api().get('/api/v1/users/max').set(auth(max)).expect(200);

      expect(self.body.data).toEqual(
        expect.objectContaining({ isPrivate: false, stats: expect.objectContaining({ movie: 1 }) }),
      );

      const visitor = await api().get('/api/v1/users/max').expect(200);

      expect(visitor.body.data).toEqual(expect.objectContaining({ isPrivate: true, library: [] }));

      const people = await api().get('/api/v1/people').set(auth(max)).expect(200);

      expect(people.body.data.map((person: { handle: string }) => person.handle)).not.toContain('max');
      await api().get('/api/v1/users/nobody-here').expect(404);
    });
  });

  it('saves search results so they can be added by id', async () => {
    const nia = await register('nia', { starterItemIds: [] });
    const search = await api()
      .get('/api/v1/catalog/search')
      .query({ q: 'essence', kind: 'track', limit: 1 })
      .expect(200);
    const itemId = search.body.data[0].id as string;

    await api()
      .post('/api/v1/library')
      .set(auth(nia))
      .send({ itemId })
      .expect(201)
      .expect((response) =>
        expect(response.body.data.item).toEqual(expect.objectContaining({ id: itemId, album: 'Made in Lagos' })),
      );
  });

  it('saves a title opened from a browse page so it can be added by id, without overwriting what search saved', async () => {
    const ola = await register('ola', { starterItemIds: [] });

    // An album opened from an artist page, never seen by search.
    await api()
      .post('/api/v1/library')
      .set(auth(ola))
      .send({ itemId: `mba_${RG_MADE_IN_LAGOS}` })
      .expect(404);
    await api().get(`/api/v1/catalog/items/mba_${RG_MADE_IN_LAGOS}`).expect(200);
    await api()
      .post('/api/v1/library')
      .set(auth(ola))
      .send({ itemId: `mba_${RG_MADE_IN_LAGOS}` })
      .expect(201);

    // Search saved this track first; its page (which has a tag search didn't) leaves the saved row as it was.
    await api().get('/api/v1/catalog/search').query({ q: 'essence', kind: 'track', limit: 1 }).expect(200);

    const page = await api().get(`/api/v1/catalog/items/mbt_${REC_ESSENCE}`).expect(200);

    expect(page.body.data.item.genres).toEqual(['Afrobeats']);

    const added = await api()
      .post('/api/v1/library')
      .set(auth(ola))
      .send({ itemId: `mbt_${REC_ESSENCE}` })
      .expect(201);

    expect(added.body.data.item.genres).toEqual([]);
  });

  it('adds titles picked from a person page, an artist page and a tracklist without opening each one', async () => {
    const pia = await register('pia', { starterItemIds: [] });

    await api().get('/api/v1/catalog/people/tmp_6193').expect(200);
    await api().get(`/api/v1/catalog/artists/mbr_${ARTIST_WIZKID}`).expect(200);
    await api().get(`/api/v1/catalog/items/mba_${RG_MADE_IN_LAGOS}`).expect(200);

    const films = ['tmm_597', 'tmt_4000', 'tmm_64690'];
    const releases = [`mba_${RG_MORE_LOVE}`, `mba_${RG_ESSENCE_SINGLE}`];
    const tracks = [`mbt_${REC_TRUE_LOVE}`, `mbt_${REC_GHETTO_LOVE}`];
    const response = await api()
      .post('/api/v1/library/batch')
      .set(auth(pia))
      .send({ itemIds: [...films, ...releases, ...tracks] })
      .expect(201);

    expect(response.body.data.failed).toEqual([]);
    expect(response.body.data.added.map((entry: { item: { id: string } }) => entry.item.id)).toEqual([
      ...films,
      ...releases,
      ...tracks,
    ]);

    const playlist = await api()
      .post('/api/v1/playlists')
      .set(auth(pia))
      .send({ title: 'Picked from pages', visibility: 'public' })
      .expect(201);
    const filled = await api()
      .post(`/api/v1/playlists/${playlist.body.data.id}/items`)
      .set(auth(pia))
      .send({ itemIds: tracks })
      .expect(200);

    expect(filled.body.data.items.map((item: { id: string }) => item.id)).toEqual(tracks);
  });

  it('names a saved title from the database when the app sends no title for its links', async () => {
    const response = await api().get('/api/v1/catalog/items/tmm_954/links?region=NG').expect(200);

    expect(response.body.data.offers.stream[1]).toEqual(
      expect.objectContaining({ name: 'Netflix', url: 'https://www.netflix.com/search?q=Mission%3A%20Impossible' }),
    );
  });

  it('reports the database in health', async () => {
    await api()
      .get('/api/v1/health')
      .expect(200)
      .expect((response) => expect(response.body.data.database).toBe('up'));
  });
  describe('friend reviews', () => {
    type ReviewsView = {
      myEntryId: string | null;
      mine: { rating: number; note: string; isPublic: boolean } | null;
      friends: { user: { handle: string }; rating: number; note: string; requested: boolean }[];
      pending: { id: string; user: { handle: string } }[];
      askedOfMe: { id: string; user: { handle: string } }[];
    };

    const reviewsOf = async (session: Session, itemId: string): Promise<ReviewsView> =>
      (await api().get(`/api/v1/reviews/items/${itemId}`).set(auth(session)).expect(200)).body.data as ReviewsView;
    const handles = (rows: { user: { handle: string } }[]): string[] => rows.map((row) => row.user.handle);

    const entryFor = async (session: Session, itemId: string): Promise<string> => {
      const library = await api().get('/api/v1/library').set(auth(session)).expect(200);

      return (library.body.data as { id: string; item: { id: string } }[]).find((entry) => entry.item.id === itemId)
        ?.id as string;
    };

    const notesOf = async (session: Session): Promise<{ title: string; link: string | null }[]> =>
      (await api().get('/api/v1/notifications').set(auth(session)).expect(200)).body.data;

    let ana: Session;
    let ben: Session;
    let cy: Session;
    let dee: Session;

    beforeAll(async () => {
      ana = await register('rv_ana');
      ben = await register('rv_ben');
      cy = await register('rv_cy');
      dee = await register('rv_dee');
      await api().patch('/api/v1/me').set(auth(cy)).send({ isProfilePublic: false }).expect(200);

      const group = (await api().post('/api/v1/groups').set(auth(ana)).send({ name: 'Review club' }).expect(201)).body
        .data as { inviteCode: string };

      await api().post('/api/v1/invites/accept').set(auth(ben)).send({ code: group.inviteCode }).expect(200);
      await api().post('/api/v1/invites/accept').set(auth(cy)).send({ code: group.inviteCode }).expect(200);
    });

    it('lists friends as the people someone shares a group or playlist with', async () => {
      const friends = await api().get('/api/v1/people/friends').set(auth(ana)).expect(200);

      expect(friends.body.data.map((user: { handle: string }) => user.handle)).toEqual(['rv_ben', 'rv_cy']);

      const none = await api().get('/api/v1/people/friends').set(auth(dee)).expect(200);

      expect(none.body.data).toEqual([]);
    });

    it('asks friends only, and never oneself', async () => {
      const notFriend = await api()
        .post('/api/v1/reviews/requests')
        .set(auth(ana))
        .send({ itemId: 'tmm_56292', userIds: [ben.user.id, dee.user.id] })
        .expect(400);

      expect(notFriend.body.error.details).toEqual(expect.objectContaining({ userIds: expect.any(String) }));
      await api()
        .post('/api/v1/reviews/requests')
        .set(auth(ana))
        .send({ itemId: 'tmm_56292', userIds: [ana.user.id] })
        .expect(400);
      await api()
        .post('/api/v1/reviews/requests')
        .set(auth(ana))
        .send({ itemId: 'tmm_unknown', userIds: [ben.user.id] })
        .expect(404);
      expect((await reviewsOf(ana, 'tmm_56292')).pending).toEqual([]);
    });

    it('shows an ask as pending to the asker and as asked to each friend, with a notification', async () => {
      const asked = await api()
        .post('/api/v1/reviews/requests')
        .set(auth(ana))
        .send({ itemId: 'tmm_56292', userIds: [ben.user.id, cy.user.id, ben.user.id] })
        .expect(201);

      expect(handles(asked.body.data.pending)).toEqual(['rv_ben', 'rv_cy']);
      // Asking again adds nothing.
      await api()
        .post('/api/v1/reviews/requests')
        .set(auth(ana))
        .send({ itemId: 'tmm_56292', userIds: [ben.user.id] })
        .expect(201);
      expect(handles((await reviewsOf(ana, 'tmm_56292')).pending)).toEqual(['rv_ben', 'rv_cy']);

      const benView = await reviewsOf(ben, 'tmm_56292');

      expect(handles(benView.askedOfMe)).toEqual(['rv_ana']);
      expect(benView.myEntryId).toBeNull();

      const benNotes = (await notesOf(ben)).filter((note) => note.title.includes('asked for your review'));

      expect(benNotes).toEqual([
        expect.objectContaining({ title: 'rv_ana asked for your review', link: '/title/tmm_56292' }),
      ]);
    });

    it('answers an ask with a rated library entry, and tells the asker once', async () => {
      await api()
        .post('/api/v1/library')
        .set(auth(ben))
        .send({ itemId: 'tmm_56292', status: 'finished', rating: 4, note: 'The tower climb!' })
        .expect(201);

      const anaView = await reviewsOf(ana, 'tmm_56292');

      expect(anaView.friends).toEqual([
        expect.objectContaining({
          user: expect.objectContaining({ handle: 'rv_ben' }),
          rating: 4,
          note: 'The tower climb!',
          requested: true,
        }),
      ]);
      expect(handles(anaView.pending)).toEqual(['rv_cy']);
      expect((await reviewsOf(ben, 'tmm_56292')).askedOfMe).toEqual([]);

      // A later edit doesn't notify again.
      const benEntry = await entryFor(ben, 'tmm_56292');

      await api().patch(`/api/v1/library/${benEntry}`).set(auth(ben)).send({ rating: 5 }).expect(200);

      const told = (await notesOf(ana)).filter((note) => note.title.startsWith('rv_ben reviewed'));

      expect(told).toEqual([
        expect.objectContaining({ title: 'rv_ben reviewed Mission: Impossible - Ghost Protocol' }),
      ]);
      // Ben has reviewed it, so asking again does nothing.
      await api()
        .post('/api/v1/reviews/requests')
        .set(auth(ana))
        .send({ itemId: 'tmm_56292', userIds: [ben.user.id] })
        .expect(201);
      expect(handles((await reviewsOf(ana, 'tmm_56292')).pending)).toEqual(['rv_cy']);
    });

    it('keeps a private entry to its writer, and shares a private profile’s review only with who asked', async () => {
      await api()
        .post('/api/v1/library')
        .set(auth(cy))
        .send({ itemId: 'tmm_56292', note: 'Not for me', isPublic: false })
        .expect(201);

      expect(handles((await reviewsOf(ana, 'tmm_56292')).pending)).toEqual(['rv_cy']);

      const cyView = await reviewsOf(cy, 'tmm_56292');

      expect(cyView.mine).toEqual(expect.objectContaining({ note: 'Not for me', isPublic: false }));
      expect(handles(cyView.askedOfMe)).toEqual(['rv_ana']);
      // Ben sees Ana's ask of Cy nowhere, and Cy's review isn't Ben's to see.
      expect(handles((await reviewsOf(ben, 'tmm_56292')).friends)).toEqual([]);

      await api()
        .patch(`/api/v1/library/${await entryFor(cy, 'tmm_56292')}`)
        .set(auth(cy))
        .send({ isPublic: true })
        .expect(200);

      const anaView = await reviewsOf(ana, 'tmm_56292');

      expect(handles(anaView.friends).sort()).toEqual(['rv_ben', 'rv_cy']);
      expect(anaView.pending).toEqual([]);
      // Cy's profile is private and Ben didn't ask, so Ben still doesn't see it.
      expect(handles((await reviewsOf(ben, 'tmm_56292')).friends)).toEqual([]);
    });

    it('shows friends’ reviews without an ask when their profile is public', async () => {
      await api()
        .patch(`/api/v1/library/${await entryFor(ben, 'tmm_954')}`)
        .set(auth(ben))
        .send({ rating: 3 })
        .expect(200);
      await api()
        .patch(`/api/v1/library/${await entryFor(cy, 'tmm_954')}`)
        .set(auth(cy))
        .send({ rating: 2 })
        .expect(200);

      const anaView = await reviewsOf(ana, 'tmm_954');

      expect(anaView.friends).toEqual([expect.objectContaining({ rating: 3, requested: false })]);
      expect(handles(anaView.friends)).toEqual(['rv_ben']);
      // Dee shares nothing with them, so sees no one's.
      expect((await reviewsOf(dee, 'tmm_954')).friends).toEqual([]);
    });

    it('lets the asker cancel and the friend turn an ask down, and no one else', async () => {
      const asked = await api()
        .post('/api/v1/reviews/requests')
        .set(auth(ana))
        .send({ itemId: 'mbr_made-in-lagos', userIds: [ben.user.id, cy.user.id] })
        .expect(201);
      const [toBen, toCy] = asked.body.data.pending as { id: string }[];

      await api().delete(`/api/v1/reviews/requests/${toBen.id}`).set(auth(dee)).expect(404);
      await api().delete(`/api/v1/reviews/requests/${toBen.id}`).set(auth(ana)).expect(200);
      await api().delete(`/api/v1/reviews/requests/${toCy.id}`).set(auth(cy)).expect(200);
      await api().delete(`/api/v1/reviews/requests/${toCy.id}`).set(auth(cy)).expect(404);

      expect((await reviewsOf(ana, 'mbr_made-in-lagos')).pending).toEqual([]);
      expect((await reviewsOf(ben, 'mbr_made-in-lagos')).askedOfMe).toEqual([]);
      // Once cancelled, the same friend can be asked again.
      await api()
        .post('/api/v1/reviews/requests')
        .set(auth(ana))
        .send({ itemId: 'mbr_made-in-lagos', userIds: [ben.user.id] })
        .expect(201);
      expect(handles((await reviewsOf(ben, 'mbr_made-in-lagos')).askedOfMe)).toEqual(['rv_ana']);
    });

    it('lists reviewed titles on the profile, public ones only for others', async () => {
      const benProfile = await api().get('/api/v1/users/rv_ben').set(auth(dee)).expect(200);

      expect(benProfile.body.data.reviews.map((entry: { item: { id: string } }) => entry.item.id)).toEqual([
        'tmm_954',
        'tmm_56292',
      ]);

      await api()
        .post('/api/v1/library')
        .set(auth(ben))
        .send({ itemId: 'mbr_made-in-lagos', note: 'Just for me', isPublic: false })
        .expect(201);

      const asSeen = await api().get('/api/v1/users/rv_ben').set(auth(dee)).expect(200);
      const asSelf = await api().get('/api/v1/users/rv_ben').set(auth(ben)).expect(200);

      expect(asSeen.body.data.reviews).toHaveLength(2);
      expect(asSelf.body.data.reviews.map((entry: { item: { id: string } }) => entry.item.id)).toEqual([
        'mbr_made-in-lagos',
        'tmm_954',
        'tmm_56292',
      ]);
      // A private profile shows no reviews to others.
      expect((await api().get('/api/v1/users/rv_cy').set(auth(dee)).expect(200)).body.data.reviews).toEqual([]);
      // The starter title with no rating or note isn't a review.
      expect((await api().get('/api/v1/users/rv_ana').set(auth(ana)).expect(200)).body.data.reviews).toEqual([]);
    });
  });

  describe('friend invites', () => {
    const friendsOf = async (session: Session): Promise<string[]> =>
      (
        (await api().get('/api/v1/people/friends').set(auth(session)).expect(200)).body.data as { handle: string }[]
      ).map((user) => user.handle);

    let host: Session;
    let guest: Session;

    beforeAll(async () => {
      host = await register('fi_host');
      guest = await register('fi_guest');
    });

    it('gives everyone one invite code, made on first ask', async () => {
      const first = await api().get('/api/v1/invites/mine').set(auth(host)).expect(200);
      const again = await api().get('/api/v1/invites/mine').set(auth(host)).expect(200);

      expect(first.body.data.code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
      expect(again.body.data.code).toBe(first.body.data.code);
      // The code is never part of what others see of the person.
      const profile = await api().get('/api/v1/users/fi_host').set(auth(guest)).expect(200);

      expect(JSON.stringify(profile.body.data)).not.toContain(first.body.data.code);
    });

    it('shows who the invite is from, and refuses one’s own', async () => {
      const { code } = (await api().get('/api/v1/invites/mine').set(auth(host)).expect(200)).body.data as {
        code: string;
      };
      const seen = await api()
        .post('/api/v1/invites/resolve')
        .set(auth(guest))
        .send({ code: code.toLowerCase().replace('-', ' ') })
        .expect(200);

      expect(seen.body.data).toEqual({
        type: 'friend',
        id: host.user.id,
        name: 'fi_host Test',
        handle: 'fi_host',
        alreadyMember: false,
      });

      const own = await api().post('/api/v1/invites/accept').set(auth(host)).send({ code }).expect(400);

      expect(own.body.error.details).toEqual({ code: expect.stringContaining('your own invite') });
      await api().post('/api/v1/invites/resolve').set(auth(host)).send({ code }).expect(400);
    });

    it('makes the two friends both ways, once, and tells them both', async () => {
      const { code } = (await api().get('/api/v1/invites/mine').set(auth(host)).expect(200)).body.data as {
        code: string;
      };
      const joined = await api().post('/api/v1/invites/accept').set(auth(guest)).send({ code }).expect(200);

      expect(joined.body.data).toEqual(
        expect.objectContaining({ type: 'friend', id: host.user.id, handle: 'fi_host' }),
      );
      expect(await friendsOf(guest)).toEqual(['fi_host']);
      expect(await friendsOf(host)).toEqual(['fi_guest']);

      // Accepting again changes nothing and tells nobody twice.
      await api().post('/api/v1/invites/accept').set(auth(guest)).send({ code }).expect(200);

      const again = await api().post('/api/v1/invites/resolve').set(auth(guest)).send({ code }).expect(200);

      expect(again.body.data.alreadyMember).toBe(true);
      expect(
        await sql<{ count: string }>(
          'SELECT count(*) FROM friendships WHERE deleted_at IS NULL AND $1 IN (user_id, friend_id)',
          [host.user.id],
        ),
      ).toEqual([{ count: '2' }]);

      const hostNotes = (await api().get('/api/v1/notifications').set(auth(host)).expect(200)).body.data as {
        title: string;
        link: string;
      }[];
      const guestNotes = (await api().get('/api/v1/notifications').set(auth(guest)).expect(200)).body.data as {
        title: string;
        link: string;
      }[];

      expect(hostNotes.filter((note) => note.title === 'fi_guest accepted your invite')).toEqual([
        expect.objectContaining({ link: '/u/fi_guest' }),
      ]);
      expect(guestNotes.filter((note) => note.title === 'You and fi_host are friends')).toEqual([
        expect.objectContaining({ link: '/u/fi_host' }),
      ]);
    });

    it('lets friends made by invite ask each other for reviews and see them first in people', async () => {
      await api()
        .post('/api/v1/reviews/requests')
        .set(auth(host))
        .send({ itemId: 'tmm_56292', userIds: [guest.user.id] })
        .expect(201);

      const people = await api().get('/api/v1/people').set(auth(host)).expect(200);

      expect((people.body.data as { handle: string }[])[0].handle).toBe('fi_guest');
    });

    it('makes a new code on reset; the old one stops working and friends stay friends', async () => {
      const before = (await api().get('/api/v1/invites/mine').set(auth(host)).expect(200)).body.data.code as string;
      const reset = await api().post('/api/v1/invites/mine/reset').set(auth(host)).expect(200);

      expect(reset.body.data.code).not.toBe(before);
      expect((await api().get('/api/v1/invites/mine').set(auth(host)).expect(200)).body.data.code).toBe(
        reset.body.data.code,
      );
      await api().post('/api/v1/invites/resolve').set(auth(guest)).send({ code: before }).expect(404);
      expect(await friendsOf(host)).toEqual(['fi_guest']);
    });

    it('needs a sign-in', async () => {
      await api().get('/api/v1/invites/mine').expect(401);
    });
  });

  describe('passkeys', () => {
    const ORIGIN = 'http://localhost:8081';
    const SECOND = 'https://second.example.test';

    type Prompt = { challengeId: string; options: Record<string, unknown> & { challenge: string } };

    const addPasskey = async (
      session: Session,
      device: TestPasskey,
      name?: string,
      origin = ORIGIN,
    ): Promise<{ id: string; name: string; synced: boolean }> => {
      const prompt = (
        await api().post('/api/v1/me/passkeys/options').set(auth(session)).set('Origin', origin).expect(200)
      ).body.data as Prompt;

      expect(prompt.options).toEqual(
        expect.objectContaining({
          rp: { id: new URL(origin).hostname, name: 'My Fav to Watch' },
          authenticatorSelection: expect.objectContaining({ residentKey: 'required' }),
        }),
      );

      const response = await api()
        .post('/api/v1/me/passkeys')
        .set(auth(session))
        .send({
          challengeId: prompt.challengeId,
          response: device.register(prompt.options as never),
          ...(name ? { name } : {}),
        })
        .expect(201);

      return response.body.data;
    };

    const signInWith = async (
      device: TestPasskey,
      extra: { userHandle?: string; origin?: string } = {},
      from = ORIGIN,
    ): Promise<request.Response> => {
      const prompt = (await api().post('/api/v1/auth/passkeys/options').set('Origin', from).expect(200)).body
        .data as Prompt;

      expect(prompt.options).toEqual(
        expect.objectContaining({ rpId: new URL(from).hostname, userVerification: 'preferred' }),
      );

      return api()
        .post('/api/v1/auth/passkeys/sign-in')
        .send({ challengeId: prompt.challengeId, response: device.signIn(prompt.options as never, extra) });
    };

    it('adds a passkey to a device-only profile, which makes it an account', async () => {
      const pia = await register('pk_pia');
      const device = new TestPasskey(ORIGIN);

      expect(pia.user).toEqual(expect.objectContaining({ hasAccount: false, hasPassword: false, passkeyCount: 0 }));

      const added = await addPasskey(pia, device, 'Chrome on macOS');

      expect(added).toEqual(expect.objectContaining({ name: 'Chrome on macOS', synced: true }));
      expect(added).not.toHaveProperty('publicKey');

      const me = await api().get('/api/v1/me').set(auth(pia)).expect(200);

      expect(me.body.data).toEqual(expect.objectContaining({ hasAccount: true, hasPassword: false, passkeyCount: 1 }));

      const list = await api().get('/api/v1/me/passkeys').set(auth(pia)).expect(200);

      expect(list.body.data).toEqual([
        expect.objectContaining({ id: added.id, name: 'Chrome on macOS', lastUsedAt: null }),
      ]);
    });

    it('signs in with the passkey, with no email or password', async () => {
      const ike = await register('pk_ike');
      const device = new TestPasskey(ORIGIN, false);

      await addPasskey(ike, device);

      const first = await signInWith(device);

      expect(first.status).toBe(200);
      expect(first.body.data).toEqual(
        expect.objectContaining({
          token: expect.any(String),
          refreshToken: expect.any(String),
          user: expect.objectContaining({ id: ike.user.id, passkeyCount: 1, hasAccount: true }),
        }),
      );

      // A passkey is a way back in, so this sign-in ends 30 days from now like a password one.
      expect((await tokenRow(first.body.data.refreshToken)).session_ends_at).not.toBeNull();

      // A device-bound key counts up; a second sign-in still works and the list shows it was used.
      expect((await signInWith(device)).status).toBe(200);

      const list = await api().get('/api/v1/me/passkeys').set(auth(first.body.data)).expect(200);

      expect(list.body.data[0]).toEqual(
        expect.objectContaining({ name: 'Passkey', synced: false, lastUsedAt: expect.any(String) }),
      );
    });

    it('uses each prompt once', async () => {
      const ola = await register('pk_ola');
      const device = new TestPasskey(ORIGIN);

      await addPasskey(ola, device);

      const prompt = (await api().post('/api/v1/auth/passkeys/options').set('Origin', ORIGIN).expect(200)).body
        .data as Prompt;
      const answer = { challengeId: prompt.challengeId, response: device.signIn(prompt.options as never) };

      await api().post('/api/v1/auth/passkeys/sign-in').send(answer).expect(200);

      const again = await api().post('/api/v1/auth/passkeys/sign-in').send(answer).expect(400);

      expect(again.body.error.code).toBe('PASSKEY_EXPIRED');
    });

    it('refuses an answer from another site or for another account', async () => {
      const kai = await register('pk_kai');
      const device = new TestPasskey(ORIGIN);

      await addPasskey(kai, device);

      // A look-alike site relaying the prompt: the browser names its own origin, which the server refuses.
      const phished = await signInWith(device, { origin: 'https://evil.example.com' });

      expect(phished.status).toBe(401);
      expect(phished.body.error.code).toBe('PASSKEY_NOT_VERIFIED');

      const someoneElse = Buffer.from('00000000-0000-4000-8000-000000000000').toString('base64url');
      const wrongHandle = await signInWith(device, { userHandle: someoneElse });

      expect(wrongHandle.status).toBe(401);
      expect(wrongHandle.body.error.code).toBe('PASSKEY_NOT_VERIFIED');
    });

    it('lets each listed web address use passkeys of its own', async () => {
      const tia = await register('pk_two_sites');
      const local = new TestPasskey(ORIGIN);
      const second = new TestPasskey(SECOND);

      await addPasskey(tia, local);
      await addPasskey(tia, second, 'Second site', SECOND);

      expect((await signInWith(local)).status).toBe(200);
      expect((await signInWith(second, {}, SECOND)).status).toBe(200);

      // A passkey answers only for the address it was made on.
      const crossed = await signInWith(second, {}, ORIGIN);

      expect(crossed.status).toBe(401);
      expect(crossed.body.error.code).toBe('PASSKEY_NOT_VERIFIED');

      // An address that isn't listed gets no prompt at all.
      const unlisted = await api().post('/api/v1/auth/passkeys/options').set('Origin', 'https://evil.example.com');

      expect(unlisted.status).toBe(400);
      expect(unlisted.body.error.code).toBe('PASSKEY_SITE_NOT_ALLOWED');

      // A request that names no address (not from a browser) gets the first https one.
      const bare = (await api().post('/api/v1/auth/passkeys/options').expect(200)).body.data as Prompt;

      expect(bare.options).toEqual(expect.objectContaining({ rpId: 'second.example.test' }));
    });

    it('says a removed or unknown passkey is not linked to an account', async () => {
      const lee = await register('pk_lee');
      const device = new TestPasskey(ORIGIN);
      const added = await addPasskey(lee, device);

      await api().delete(`/api/v1/me/passkeys/${added.id}`).set(auth(lee)).expect(200);

      const me = await api().get('/api/v1/me').set(auth(lee)).expect(200);

      expect(me.body.data).toEqual(expect.objectContaining({ hasAccount: false, passkeyCount: 0 }));

      const removed = await signInWith(device);

      expect(removed.status).toBe(401);
      expect(removed.body.error.code).toBe('PASSKEY_UNKNOWN');
      expect((await signInWith(new TestPasskey(ORIGIN))).body.error.code).toBe('PASSKEY_UNKNOWN');
    });

    it('keeps passkeys to their owner', async () => {
      const max = await register('pk_max');
      const sam = await register('pk_sam');
      const added = await addPasskey(max, new TestPasskey(ORIGIN));

      await api().delete(`/api/v1/me/passkeys/${added.id}`).set(auth(sam)).expect(404);
      await api().delete('/api/v1/me/passkeys/not-a-uuid').set(auth(sam)).expect(404);
      expect((await api().get('/api/v1/me/passkeys').set(auth(sam)).expect(200)).body.data).toEqual([]);

      // Sam can't finish a prompt that was made for Max.
      const prompt = (await api().post('/api/v1/me/passkeys/options').set(auth(max)).set('Origin', ORIGIN).expect(200))
        .body.data as Prompt;
      const stolen = await api()
        .post('/api/v1/me/passkeys')
        .set(auth(sam))
        .send({ challengeId: prompt.challengeId, response: new TestPasskey(ORIGIN).register(prompt.options as never) })
        .expect(400);

      expect(stolen.body.error.code).toBe('PASSKEY_EXPIRED');
    });

    it('refuses the same passkey twice and needs a sign-in to add one', async () => {
      const zoe = await register('pk_zoe');
      const device = new TestPasskey(ORIGIN);

      await addPasskey(zoe, device);

      const prompt = (await api().post('/api/v1/me/passkeys/options').set(auth(zoe)).set('Origin', ORIGIN).expect(200))
        .body.data as Prompt & {
        options: { excludeCredentials: { id: string }[] };
      };

      expect(prompt.options.excludeCredentials.map((row) => row.id)).toEqual([device.id]);

      const twice = await api()
        .post('/api/v1/me/passkeys')
        .set(auth(zoe))
        .send({ challengeId: prompt.challengeId, response: device.register(prompt.options as never) })
        .expect(409);

      expect(twice.body.error.code).toBe('PASSKEY_EXISTS');
      await api().post('/api/v1/me/passkeys/options').expect(401);
      await api().get('/api/v1/me/passkeys').expect(401);
    });

    it('lets a passkey-only account add an email and password later', async () => {
      const una = await register('pk_una');

      await addPasskey(una, new TestPasskey(ORIGIN));

      const account = await api()
        .post('/api/v1/me/account')
        .set(auth(una))
        .send({ email: 'una@example.com', password: 'correct horse battery' })
        .expect(200);

      expect(account.body.data).toEqual(expect.objectContaining({ hasPassword: true, passkeyCount: 1 }));
    });
  });
});
