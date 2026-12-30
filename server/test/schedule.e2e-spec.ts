import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { jest } from '@jest/globals';
import webpush from 'web-push';
import { configureApp } from '../src/bootstrap.js';
import { MediaItemEntity } from '../src/media/media-item.entity.js';
import { resetDatabase, TEST_DATABASE_URL } from './database.js';
import { createTestModule } from './testing-module.js';

const describeWithDatabase = TEST_DATABASE_URL ? describe : describe.skip;

type Session = { token: string; user: { id: string } };

type EventView = {
  id: string;
  item: { id: string; title: string };
  season: number | null;
  episode: number | null;
  episodeTitle: string | null;
  startsAt: string;
  endsAt: string;
  status: 'planned' | 'watched' | 'missed';
  pinned: boolean;
  planId: string | null;
  needsAnswer: boolean;
};

const H = 60 * 60_000;
const D = 24 * H;

/** Every day 18:00 to 23:00 UTC. */
const EVENINGS = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: 18 * 60, end: 23 * 60 }));

const minutes = (event: EventView): number => (Date.parse(event.endsAt) - Date.parse(event.startsAt)) / 60_000;

/** True when the event sits inside 18:00 to 23:00 UTC on one day. */
const insideEvenings = (event: EventView): boolean => {
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  const startMinute = start.getUTCHours() * 60 + start.getUTCMinutes();
  const endMinute = end.getUTCHours() * 60 + end.getUTCMinutes() || 24 * 60;

  return start.toISOString().slice(0, 10) === new Date(end.getTime() - 1).toISOString().slice(0, 10)
    ? startMinute >= 18 * 60 && endMinute <= 23 * 60
    : false;
};

const overlaps = (a: EventView, b: EventView): boolean =>
  Date.parse(a.startsAt) < Date.parse(b.endsAt) && Date.parse(b.startsAt) < Date.parse(a.endsAt);

describeWithDatabase('Watch schedule (e2e)', () => {
  let app: INestApplication;
  const api = (): ReturnType<typeof request> => request(app.getHttpServer());
  const auth = (session: Session): { Authorization: string } => ({ Authorization: `Bearer ${session.token}` });
  const sql = <Row = unknown>(query: string, params: unknown[] = []): Promise<Row[]> =>
    app.get(DataSource).query(query, params);

  const register = async (handle: string): Promise<Session> => {
    const response = await api()
      .post('/api/v1/auth/register')
      .send({ name: `${handle} Test`, handle, favoriteGenres: ['Drama'], starterItemIds: [] })
      .expect(201);

    return response.body.data as Session;
  };

  const events = async (
    session: Session,
    from = Date.now() - 3 * D,
    to = Date.now() + 30 * D,
  ): Promise<EventView[]> => {
    const response = await api()
      .get('/api/v1/schedule/events')
      .query({ from: new Date(from).toISOString(), to: new Date(to).toISOString() })
      .set(auth(session))
      .expect(200);

    return response.body.data as EventView[];
  };

  const evenings = async (session: Session): Promise<void> => {
    await api()
      .put('/api/v1/schedule/settings')
      .set(auth(session))
      .send({ timeZone: 'UTC', slots: EVENINGS, episodesPerDay: 2 })
      .expect(200);
  };

  beforeAll(async () => {
    await resetDatabase();

    const test = await createTestModule({ accounts: true });

    app = test.module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();

    await app
      .get(DataSource)
      .getRepository(MediaItemEntity)
      .insert([
        {
          id: 'tmt_95396',
          kind: 'show',
          title: 'Severance',
          creator: 'Dan Erickson',
          cast: null,
          album: null,
          year: 2022,
          genres: ['Drama'],
          country: 'US',
          detail: '2 seasons',
          imageUrl: null,
          source: 'tmdb',
        },
        {
          id: 'tmm_353081',
          kind: 'movie',
          title: 'Mission: Impossible - Fallout',
          creator: 'Christopher McQuarrie',
          cast: null,
          album: null,
          year: 2018,
          genres: ['Action'],
          country: 'US',
          detail: '2h 27m',
          imageUrl: null,
          source: 'tmdb',
        },
      ]);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('watch times', () => {
    it('starts with weeknight and weekend times in the device zone, and saves new ones', async () => {
      const ada = await register('sched_times');
      const before = await api()
        .get('/api/v1/schedule/settings')
        .query({ timeZone: 'Africa/Lagos' })
        .set(auth(ada))
        .expect(200);

      expect(before.body.data).toEqual(
        expect.objectContaining({ timeZone: 'Africa/Lagos', saved: false, episodesPerDay: 2 }),
      );
      expect(before.body.data.slots).toContainEqual({ day: 1, start: 1200, end: 1380 });
      expect(before.body.data.slots).toContainEqual({ day: 6, start: 840, end: 1380 });

      await api()
        .put('/api/v1/schedule/settings')
        .set(auth(ada))
        .send({ timeZone: 'Mars/Olympus', slots: [] })
        .expect(400)
        .expect(({ body }) => expect(body.error.details).toEqual({ timeZone: 'That time zone is not known.' }));
      await api()
        .put('/api/v1/schedule/settings')
        .set(auth(ada))
        .send({ timeZone: 'UTC', slots: [{ day: 1, start: 600, end: 540 }] })
        .expect(400);

      await evenings(ada);

      const after = await api().get('/api/v1/schedule/settings').set(auth(ada)).expect(200);

      expect(after.body.data).toEqual({ timeZone: 'UTC', slots: EVENINGS, episodesPerDay: 2, saved: true });
    });
  });

  describe('series', () => {
    it('lists a show’s seasons and episodes without specials', async () => {
      const ada = await register('sched_seasons');
      const seasons = await api().get('/api/v1/schedule/shows/tmt_95396/seasons').set(auth(ada)).expect(200);

      expect(seasons.body.data).toEqual([
        { season: 1, name: 'Season 1', episodeCount: 3 },
        { season: 2, name: 'Season 2', episodeCount: 3 },
      ]);

      const episodes = await api().get('/api/v1/schedule/shows/tmt_95396/seasons/1').set(auth(ada)).expect(200);

      // An episode TMDB gives no length gets the show's usual length.
      expect(episodes.body.data.map((entry: { minutes: number }) => entry.minutes)).toEqual([57, 55, 50]);
      await api().get('/api/v1/schedule/shows/tmm_954/seasons').set(auth(ada)).expect(404);
    });

    it('fills watch times with aired episodes in order, at most the daily number, and adds the show to the library', async () => {
      const ada = await register('sched_fill');

      await evenings(ada);

      const started = await api()
        .post('/api/v1/schedule/series')
        .set(auth(ada))
        .send({ itemId: 'tmt_95396' })
        .expect(201);

      expect(started.body.data).toEqual(
        expect.objectContaining({
          startSeason: 1,
          startEpisode: 1,
          episodesPerDay: 2,
          status: 'active',
          upcomingCount: 5,
        }),
      );
      await api().post('/api/v1/schedule/series').set(auth(ada)).send({ itemId: 'tmt_95396' }).expect(409);

      const placed = await events(ada);

      // Season 2 episode 3 hasn't aired, so five episodes go on the calendar.
      expect(placed.map((event) => `${event.season}x${event.episode}`)).toEqual(['1x1', '1x2', '1x3', '2x1', '2x2']);
      expect(placed.every((event) => !event.pinned && event.planId === started.body.data.id)).toBe(true);
      expect(placed.every(insideEvenings)).toBe(true);
      expect(placed.map(minutes)).toEqual([57, 55, 50, 60, 50]);

      const perDay = new Map<string, number>();

      for (const event of placed) {
        const day = event.startsAt.slice(0, 10);

        perDay.set(day, (perDay.get(day) ?? 0) + 1);
      }

      expect(Math.max(...perDay.values())).toBeLessThanOrEqual(2);

      const library = await api().get('/api/v1/library').set(auth(ada)).expect(200);

      expect(
        library.body.data.map((entry: { item: { id: string }; status: string }) => [entry.item.id, entry.status]),
      ).toEqual([['tmt_95396', 'unwatched']]);
    });

    it('moves filled-in episodes around a film placed by hand and keeps their order', async () => {
      const ada = await register('sched_around');

      await evenings(ada);
      await api().post('/api/v1/schedule/series').set(auth(ada)).send({ itemId: 'tmt_95396' }).expect(201);

      const [first] = await events(ada);
      const film = await api()
        .post('/api/v1/schedule/events')
        .set(auth(ada))
        .send({ itemId: 'tmm_353081', startsAt: first.startsAt })
        .expect(201);

      // The film's length comes from its saved runtime.
      expect(minutes(film.body.data)).toBe(147);
      expect(film.body.data.pinned).toBe(true);

      const after = await events(ada);
      const episodes = after.filter((event) => event.season !== null);

      expect(episodes.map((event) => `${event.season}x${event.episode}`)).toEqual(['1x1', '1x2', '1x3', '2x1', '2x2']);
      expect(episodes.some((event) => overlaps(event, film.body.data))).toBe(false);
      // The same episode keeps its id when only its time changes.
      expect(episodes[0].id).toBe(first.id);

      // Moving the film to the next free time takes the first watch time, ahead of the series.
      const moved = await api()
        .post(`/api/v1/schedule/events/${film.body.data.id}/reschedule`)
        .set(auth(ada))
        .send({})
        .expect(200);

      // The first evening with 147 free minutes, counting only fixed things (none here): tonight if
      // enough of it is left, else tomorrow at 18:00.
      const step = 5 * 60_000;
      const tonight = new Date();

      tonight.setUTCHours(18, 0, 0, 0);

      const from = Math.max(tonight.getTime(), Math.ceil(Date.now() / step) * step);
      const expected = from + 147 * 60_000 <= tonight.getTime() + 5 * H ? from : tonight.getTime() + D;

      expect(Date.parse(moved.body.data.startsAt)).toBeLessThanOrEqual(expected + step);
      expect(Date.parse(moved.body.data.startsAt)).toBeGreaterThanOrEqual(expected - step);
      expect(
        (await events(ada)).filter((event) => event.season !== null).some((event) => overlaps(event, moved.body.data)),
      ).toBe(false);
    });

    it('pins a dragged episode where it lands, and hands it back to the series on undo', async () => {
      const ada = await register('sched_drag');

      await evenings(ada);
      await api().post('/api/v1/schedule/series').set(auth(ada)).send({ itemId: 'tmt_95396' }).expect(201);

      const before = await events(ada);
      const [first] = before;
      const later = new Date(Date.parse(first.startsAt) + 3 * D);
      const length = Date.parse(first.endsAt) - Date.parse(first.startsAt);

      const moved = await api()
        .patch(`/api/v1/schedule/events/${first.id}`)
        .set(auth(ada))
        .send({ startsAt: later.toISOString(), endsAt: new Date(later.getTime() + length).toISOString() })
        .expect(200);

      expect(moved.body.data).toEqual(expect.objectContaining({ id: first.id, pinned: true, startsAt: later.toISOString() }));
      // The rest of the series fills the time it left, without overlapping it.
      const filled = (await events(ada)).filter((event) => event.id !== first.id);

      expect(filled.some((event) => Date.parse(event.startsAt) === Date.parse(first.startsAt))).toBe(true);
      expect(filled.some((event) => overlaps(event, moved.body.data))).toBe(false);

      // Undo: back to its old time and the series' to move again.
      const undone = await api()
        .patch(`/api/v1/schedule/events/${first.id}`)
        .set(auth(ada))
        .send({ startsAt: first.startsAt, endsAt: first.endsAt, pinned: false })
        .expect(200);

      expect(undone.body.data).toEqual(expect.objectContaining({ pinned: false, startsAt: first.startsAt }));
      expect((await events(ada)).map((event) => [event.id, event.startsAt])).toEqual(
        before.map((event) => [event.id, event.startsAt]),
      );
    });

    it('keeps a film placed by hand pinned', async () => {
      const ada = await register('sched_pin_film');
      const film = await api()
        .post('/api/v1/schedule/events')
        .set(auth(ada))
        .send({ itemId: 'tmm_353081', startsAt: new Date(Date.now() + 2 * D).toISOString() })
        .expect(201);

      await api()
        .patch(`/api/v1/schedule/events/${film.body.data.id}`)
        .set(auth(ada))
        .send({ pinned: false })
        .expect(400);
    });

    it('puts a missed episode back in line and leaves the missed one on the calendar', async () => {
      const ada = await register('sched_missed');

      await evenings(ada);
      await api().post('/api/v1/schedule/series').set(auth(ada)).send({ itemId: 'tmt_95396' }).expect(201);

      const [first] = await events(ada);

      // As if the first episode was last night.
      await sql(
        `UPDATE watch_events SET starts_at = now() - interval '26 hours', ends_at = now() - interval '25 hours' WHERE id = $1`,
        [first.id],
      );
      await api().patch(`/api/v1/schedule/events/${first.id}`).set(auth(ada)).send({ status: 'missed' }).expect(200);

      const after = await events(ada);
      const missed = after.find((event) => event.id === first.id);
      const again = after.filter((event) => event.id !== first.id && event.season === 1 && event.episode === 1);

      expect(missed?.status).toBe('missed');
      expect(again).toHaveLength(1);
      expect(Date.parse(again[0].startsAt)).toBeGreaterThan(Date.now());
    });

    it('takes the filled-in episodes off when the series stops, and keeps ones placed by hand', async () => {
      const ada = await register('sched_stop');

      await evenings(ada);

      const started = await api()
        .post('/api/v1/schedule/series')
        .set(auth(ada))
        .send({ itemId: 'tmt_95396', season: 2, episode: 1, episodesPerDay: 1 })
        .expect(201);
      const pinned = await api()
        .post('/api/v1/schedule/events')
        .set(auth(ada))
        .send({ itemId: 'tmt_95396', season: 1, episode: 2, startsAt: new Date(Date.now() + 10 * D).toISOString() })
        .expect(201);

      expect(pinned.body.data).toEqual(
        expect.objectContaining({ episodeTitle: 'Half Loop', planId: started.body.data.id, pinned: true }),
      );
      expect((await events(ada)).map((event) => `${event.season}x${event.episode}`)).toEqual(['2x1', '2x2', '1x2']);

      await api().delete(`/api/v1/schedule/series/${started.body.data.id}`).set(auth(ada)).expect(200);

      expect((await events(ada)).map((event) => `${event.season}x${event.episode}`)).toEqual(['1x2']);
    });
  });

  describe('films and answers', () => {
    it('marks a watched film finished in the library, and moves one to the next free watch time', async () => {
      const ada = await register('sched_film');

      await evenings(ada);

      const start = new Date(Date.now() + 2 * D);

      start.setUTCHours(19, 0, 0, 0);

      const film = await api()
        .post('/api/v1/schedule/events')
        .set(auth(ada))
        .send({
          itemId: 'tmm_353081',
          startsAt: start.toISOString(),
          endsAt: new Date(start.getTime() + 2 * H).toISOString(),
        })
        .expect(201);

      const moved = await api()
        .post(`/api/v1/schedule/events/${film.body.data.id}/reschedule`)
        .set(auth(ada))
        .send({})
        .expect(200);

      expect(minutes(moved.body.data)).toBe(120);
      expect(insideEvenings(moved.body.data)).toBe(true);
      expect(Date.parse(moved.body.data.startsAt)).toBeLessThan(start.getTime());

      await api()
        .patch(`/api/v1/schedule/events/${film.body.data.id}`)
        .set(auth(ada))
        .send({ status: 'watched' })
        .expect(200);

      const library = await api().get('/api/v1/library').set(auth(ada)).expect(200);

      expect(library.body.data[0]).toEqual(expect.objectContaining({ status: 'finished' }));
      await api()
        .post('/api/v1/schedule/events')
        .set(auth(ada))
        .send({ itemId: 'mbr_made-in-lagos', startsAt: start.toISOString() })
        .expect(400);
    });

    it('removes an event and puts it back', async () => {
      const ada = await register('sched_undo');
      const film = await api()
        .post('/api/v1/schedule/events')
        .set(auth(ada))
        .send({ itemId: 'tmm_353081', startsAt: new Date(Date.now() + D).toISOString(), timeZone: 'Europe/London' })
        .expect(201);

      // The first thing scheduled saves the starting watch times in the device's zone.
      const settings = await api().get('/api/v1/schedule/settings').set(auth(ada)).expect(200);

      expect(settings.body.data).toEqual(expect.objectContaining({ timeZone: 'Europe/London', saved: true }));

      await api().delete(`/api/v1/schedule/events/${film.body.data.id}`).set(auth(ada)).expect(200);
      expect(await events(ada)).toEqual([]);
      await api().post(`/api/v1/schedule/events/${film.body.data.id}/restore`).set(auth(ada)).expect(200);
      expect((await events(ada)).map((event) => event.id)).toEqual([film.body.data.id]);
    });

    it('asks once when a watch ends, by notification and web push, and flags it missed after a day', async () => {
      const ada = await register('sched_ask');
      const sends = jest
        .spyOn(webpush, 'sendNotification')
        .mockResolvedValue({ statusCode: 201, body: '', headers: {} });
      const ended = await api()
        .post('/api/v1/schedule/events')
        .set(auth(ada))
        .send({
          itemId: 'tmm_353081',
          startsAt: new Date(Date.now() - 3 * H).toISOString(),
          endsAt: new Date(Date.now() - H).toISOString(),
        })
        .expect(201);
      const old = await api()
        .post('/api/v1/schedule/events')
        .set(auth(ada))
        .send({
          itemId: 'tmt_95396',
          season: 1,
          episode: 1,
          startsAt: new Date(Date.now() - 2 * D).toISOString(),
        })
        .expect(201);

      await api()
        .post('/api/v1/push/subscriptions')
        .set(auth(ada))
        .send({ endpoint: 'https://push.example.test/abc', keys: { p256dh: 'BKey', auth: 'secret' } })
        .expect(200);

      const key = await api().get('/api/v1/push/key').set(auth(ada)).expect(200);

      expect(key.body.data.publicKey).toBe(process.env.VAPID_PUBLIC_KEY);

      const first = await api().get('/api/v1/schedule/prompts').set(auth(ada)).expect(200);

      expect(first.body.data.map((event: EventView) => [event.id, event.needsAnswer])).toEqual([
        [ended.body.data.id, true],
      ]);

      const second = await api().get('/api/v1/schedule/prompts').set(auth(ada)).expect(200);

      expect(second.body.data).toHaveLength(1);

      const notes = await api().get('/api/v1/notifications').set(auth(ada)).expect(200);
      const asks = notes.body.data.filter((note: { title: string }) => note.title.startsWith('Did you watch'));

      // One ask for the film; the two-day-old episode was flagged missed without one.
      expect(asks).toEqual([
        expect.objectContaining({
          title: 'Did you watch Mission: Impossible - Fallout?',
          link: `/schedule/event/${ended.body.data.id}`,
        }),
      ]);
      expect(sends).toHaveBeenCalledTimes(1);
      expect(JSON.parse(sends.mock.calls[0][1] as string)).toEqual(
        expect.objectContaining({ url: `/schedule/event/${ended.body.data.id}` }),
      );

      const missed = await api().get(`/api/v1/schedule/events/${old.body.data.id}`).set(auth(ada)).expect(200);

      expect(missed.body.data.status).toBe('missed');

      // A browser that dropped the subscription is forgotten on the next send.
      sends.mockRejectedValueOnce(Object.assign(new Error('gone'), { statusCode: 410 }));
      await sql(`UPDATE watch_events SET prompted_at = NULL WHERE id = $1`, [ended.body.data.id]);
      await api().get('/api/v1/schedule/prompts').set(auth(ada)).expect(200);

      const left = await sql<{ count: string }>(
        `SELECT count(*) FROM push_subscriptions WHERE user_id = $1 AND deleted_at IS NULL`,
        [ada.user.id],
      );

      expect(left[0].count).toBe('0');
      sends.mockRestore();
    });

    it('runs the sweep for a timer only with the secret', async () => {
      await api().get('/api/v1/schedule/sweep').expect(401);
      await api().get('/api/v1/schedule/sweep').set('Authorization', 'Bearer wrong-secret-0123456789').expect(401);

      const swept = await api()
        .get('/api/v1/schedule/sweep')
        .set('Authorization', `Bearer ${process.env.CRON_SECRET}`)
        .expect(200);

      expect(swept.body.data).toEqual({ asked: expect.any(Number), missed: expect.any(Number) });
    });

    it('keeps each person’s calendar to themselves', async () => {
      const ada = await register('sched_mine');
      const eve = await register('sched_theirs');
      const film = await api()
        .post('/api/v1/schedule/events')
        .set(auth(ada))
        .send({ itemId: 'tmm_353081', startsAt: new Date(Date.now() + D).toISOString() })
        .expect(201);

      await api().get(`/api/v1/schedule/events/${film.body.data.id}`).set(auth(eve)).expect(404);
      await api()
        .patch(`/api/v1/schedule/events/${film.body.data.id}`)
        .set(auth(eve))
        .send({ status: 'watched' })
        .expect(404);
      expect(await events(eve)).toEqual([]);
    });
  });
});
