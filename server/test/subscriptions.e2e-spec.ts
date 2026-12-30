import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { jest } from '@jest/globals';
import webpush from 'web-push';
import { configureApp } from '../src/bootstrap.js';
import { resetDatabase, TEST_DATABASE_URL } from './database.js';
import { createTestModule } from './testing-module.js';

const describeWithDatabase = TEST_DATABASE_URL ? describe : describe.skip;

type Session = { token: string; user: { id: string; handle: string } };

type Story = {
  id: string;
  kind: string;
  text: string;
  target: { type: string; id: string; name: string; link: string };
  actor: { id: string; handle: string };
  items: { item: { id: string; title: string }; rating: number | null }[];
  count: number;
  subject?: { id: string; title: string };
  unread: boolean;
};

const IMPOSSIBLE = 'tmm_954';
const GHOST_PROTOCOL = 'tmm_56292';
const MADE_IN_LAGOS = 'mbr_made-in-lagos';

describeWithDatabase('Subscriptions and updates (e2e)', () => {
  let app: INestApplication;
  const api = (): ReturnType<typeof request> => request(app.getHttpServer());
  const auth = (session: Session): { Authorization: string } => ({ Authorization: `Bearer ${session.token}` });
  const sql = <Row = unknown>(query: string, params: unknown[] = []): Promise<Row[]> =>
    app.get(DataSource).query(query, params);

  const register = async (handle: string, name = `${handle} Test`): Promise<Session> => {
    const response = await api()
      .post('/api/v1/auth/register')
      .send({ name, handle, favoriteGenres: ['Drama'], starterItemIds: [] })
      .expect(201);

    return response.body.data as Session;
  };

  const feed = async (session: Session): Promise<{ stories: Story[]; unread: number }> => {
    const response = await api().get('/api/v1/updates').set(auth(session)).expect(200);

    return { stories: response.body.data as Story[], unread: response.body.meta.unread as number };
  };

  const playlist = async (
    owner: Session,
    title: string,
    visibility: 'public' | 'private' = 'public',
    groupId?: string,
  ): Promise<{ id: string; inviteCode: string }> => {
    const response = await api()
      .post('/api/v1/playlists')
      .set(auth(owner))
      .send({ title, visibility, ...(groupId ? { groupId } : {}) })
      .expect(201);

    return response.body.data;
  };

  const addTitles = async (session: Session, playlistId: string, itemIds: string[]): Promise<void> => {
    await api().post(`/api/v1/playlists/${playlistId}/items`).set(auth(session)).send({ itemIds }).expect(200);
  };

  const subscribe = (session: Session, type: string, id: string): request.Test =>
    api().put(`/api/v1/subscriptions/${type}/${id}`).set(auth(session));

  beforeAll(async () => {
    await resetDatabase();

    const test = await createTestModule({ accounts: true });

    app = test.module.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('subscribing', () => {
    it('subscribes to what one can open, once, and unsubscribes', async () => {
      const ada = await register('sub_ada', 'Ada Lovelace');
      const ben = await register('sub_ben');
      const open = await playlist(ada, 'Friday Movies');
      const closed = await playlist(ada, 'Secret Picks', 'private');

      await subscribe(ben, 'playlist', open.id).expect(200, { data: { subscribed: true }, meta: null, error: null });
      await subscribe(ben, 'playlist', open.id).expect(200);

      const denied = await subscribe(ben, 'playlist', closed.id).expect(403);

      expect(denied.body.error.message).toBe('This playlist is private. Ask for an invite code.');
      await subscribe(ben, 'playlist', '00000000-0000-4000-8000-000000000000').expect(404);
      await subscribe(ben, 'shelf', open.id).expect(400);
      await subscribe(ben, 'playlist', 'not-an-id').expect(400);

      const own = await subscribe(ada, 'library', ada.user.id).expect(409);

      expect(own.body.error.code).toBe('OWN_LIBRARY');
      await subscribe(ben, 'library', ada.user.id).expect(200);

      const status = await api().get(`/api/v1/subscriptions/playlist/${open.id}`).set(auth(ben)).expect(200);

      expect(status.body.data).toEqual({ subscribed: true });

      const list = await api().get('/api/v1/subscriptions').set(auth(ben)).expect(200);

      expect(list.body.data.map((row: { target: { type: string; name: string; link: string } }) => row.target)).toEqual(
        [
          expect.objectContaining({ type: 'library', name: 'Ada Lovelace', link: '/u/sub_ada' }),
          expect.objectContaining({ type: 'playlist', name: 'Friday Movies', link: `/playlist/${open.id}` }),
        ],
      );
      expect(await sql('SELECT id FROM subscriptions WHERE user_id = $1', [ben.user.id])).toHaveLength(2);

      await api().delete(`/api/v1/subscriptions/playlist/${open.id}`).set(auth(ben)).expect(200);

      const after = await api().get(`/api/v1/subscriptions/playlist/${open.id}`).set(auth(ben)).expect(200);

      expect(after.body.data).toEqual({ subscribed: false });

      await api().get('/api/v1/subscriptions').expect(401);
      await api().get('/api/v1/updates').expect(401);
    });

    it('refuses a private profile’s library', async () => {
      const dee = await register('sub_dee');
      const ben = await register('sub_ben2');

      await api().patch('/api/v1/me').set(auth(dee)).send({ isProfilePublic: false }).expect(200);

      const denied = await subscribe(ben, 'library', dee.user.id).expect(403);

      expect(denied.body.error.message).toBe('This profile is private, so its library can’t be followed.');
    });
  });

  describe('playlist updates', () => {
    it('groups titles added together into one story, unread until the feed is opened', async () => {
      const ada = await register('pl_ada', 'Ada Lovelace');
      const ben = await register('pl_ben');
      const list = await playlist(ada, 'Friday Movies');

      // Changes before the subscription stay out of the feed.
      await addTitles(ada, list.id, [MADE_IN_LAGOS]);
      await subscribe(ben, 'playlist', list.id).expect(200);
      await subscribe(ada, 'playlist', list.id).expect(200);
      await addTitles(ada, list.id, [IMPOSSIBLE, GHOST_PROTOCOL]);

      const { stories, unread } = await feed(ben);

      expect(unread).toBe(1);
      expect(stories).toEqual([
        expect.objectContaining({
          kind: 'titles-added',
          text: 'Ada added Mission: Impossible - Ghost Protocol and Mission: Impossible to Friday Movies',
          count: 2,
          unread: true,
          target: expect.objectContaining({ type: 'playlist', id: list.id, link: `/playlist/${list.id}` }),
          actor: expect.objectContaining({ handle: 'pl_ada' }),
        }),
      ]);
      expect(stories[0].items.map((entry) => entry.item.id)).toEqual([GHOST_PROTOCOL, IMPOSSIBLE]);

      // Nobody hears about their own changes.
      expect((await feed(ada)).stories).toEqual([]);

      const badge = await api().get('/api/v1/updates/unread').set(auth(ben)).expect(200);

      expect(badge.body.data).toEqual({ count: 1 });
      await api().post('/api/v1/updates/seen').set(auth(ben)).expect(200);

      const seen = await feed(ben);

      expect(seen.unread).toBe(0);
      expect(seen.stories[0].unread).toBe(false);
    });

    it('shows titles taken out, and drops a story an undo took back', async () => {
      const ada = await register('rm_ada', 'Ada Lovelace');
      const ben = await register('rm_ben');
      const list = await playlist(ada, 'Weekend');

      await subscribe(ben, 'playlist', list.id).expect(200);
      await addTitles(ada, list.id, [IMPOSSIBLE, GHOST_PROTOCOL]);
      await api()
        .post(`/api/v1/playlists/${list.id}/items/remove`)
        .set(auth(ada))
        .send({ itemIds: [IMPOSSIBLE, MADE_IN_LAGOS] })
        .expect(200);

      let stories = (await feed(ben)).stories;

      expect(stories.map((story) => story.text)).toEqual([
        'Ada took Mission: Impossible out of Weekend',
        'Ada added Mission: Impossible - Ghost Protocol to Weekend',
      ]);

      // Putting it back (as an undo does) takes the removal out of view, and the adds read as one story.
      await addTitles(ada, list.id, [IMPOSSIBLE]);
      stories = (await feed(ben)).stories;
      expect(stories.map((story) => story.text)).toEqual([
        'Ada added Mission: Impossible and Mission: Impossible - Ghost Protocol to Weekend',
      ]);
    });

    it('tells subscribers who joined, and hides a playlist that turned private from non-members', async () => {
      const ada = await register('jn_ada', 'Ada Lovelace');
      const ben = await register('jn_ben');
      const cal = await register('jn_cal', 'Cal Jones');
      const list = await playlist(ada, 'Movie Night');

      await subscribe(ben, 'playlist', list.id).expect(200);
      await api().post('/api/v1/invites/accept').set(auth(cal)).send({ code: list.inviteCode }).expect(200);
      await subscribe(cal, 'playlist', list.id).expect(200);
      await addTitles(ada, list.id, [IMPOSSIBLE]);

      expect((await feed(ben)).stories.map((story) => story.text)).toEqual([
        'Ada added Mission: Impossible to Movie Night',
        'Cal joined Movie Night',
      ]);

      await api().patch(`/api/v1/playlists/${list.id}`).set(auth(ada)).send({ visibility: 'private' }).expect(200);

      // Ben isn't a member, so the private playlist and its stories are gone for him; Cal still sees it.
      expect((await feed(ben)).stories).toEqual([]);
      expect((await api().get('/api/v1/subscriptions').set(auth(ben)).expect(200)).body.data).toEqual([]);
      expect((await feed(cal)).stories.map((story) => story.text)).toEqual([
        'Ada added Mission: Impossible to Movie Night',
      ]);
    });
  });

  describe('group updates', () => {
    it('shows playlists started in the group and what happens in the ones a subscriber can open', async () => {
      const ada = await register('gr_ada', 'Ada Lovelace');
      const ben = await register('gr_ben');
      const group = (
        await api().post('/api/v1/groups').set(auth(ada)).send({ name: 'Film Club', visibility: 'public' }).expect(201)
      ).body.data as { id: string };

      await subscribe(ben, 'group', group.id).expect(200);

      const open = await playlist(ada, 'Club Picks', 'public', group.id);
      const closed = await playlist(ada, 'Members Only', 'private', group.id);

      await addTitles(ada, open.id, [IMPOSSIBLE]);
      await addTitles(ada, closed.id, [GHOST_PROTOCOL]);

      const { stories } = await feed(ben);

      expect(stories.map((story) => story.text)).toEqual([
        'Ada added Mission: Impossible to Club Picks',
        'Ada started Club Picks in Film Club',
      ]);
      expect(stories[1].subject).toEqual(expect.objectContaining({ id: open.id, title: 'Club Picks' }));
    });
  });

  describe('library updates', () => {
    it('shows public titles added, finished and rated, and hides them once private', async () => {
      const ada = await register('lb_ada', 'Ada Lovelace');
      const ben = await register('lb_ben');

      await subscribe(ben, 'library', ada.user.id).expect(200);

      const shown = await api().post('/api/v1/library').set(auth(ada)).send({ itemId: IMPOSSIBLE }).expect(201);

      await api().post('/api/v1/library').set(auth(ada)).send({ itemId: GHOST_PROTOCOL, isPublic: false }).expect(201);
      await api()
        .patch(`/api/v1/library/${shown.body.data.id}`)
        .set(auth(ada))
        .send({ status: 'finished', rating: 4 })
        .expect(200);

      let stories = (await feed(ben)).stories;

      expect(stories.map((story) => story.text)).toEqual([
        'Ada rated Mission: Impossible 4 stars',
        'Ada finished Mission: Impossible',
        'Ada added Mission: Impossible to their library',
      ]);
      expect(stories[0].items[0].rating).toBe(4);
      expect(stories[0].target).toEqual(expect.objectContaining({ type: 'library', link: '/u/lb_ada' }));

      // Several at once, from the select bar.
      const album = await api().post('/api/v1/library').set(auth(ada)).send({ itemId: MADE_IN_LAGOS }).expect(201);

      await api()
        .patch('/api/v1/library/batch')
        .set(auth(ada))
        .send({ ids: [album.body.data.id], status: 'in-progress' })
        .expect(200);
      stories = (await feed(ben)).stories;
      expect(stories[0].text).toBe('Ada started listening to Made in Lagos');

      await api().patch(`/api/v1/library/${shown.body.data.id}`).set(auth(ada)).send({ isPublic: false }).expect(200);
      stories = (await feed(ben)).stories;
      expect(stories.map((story) => story.items[0]?.item.id)).toEqual([MADE_IN_LAGOS, MADE_IN_LAGOS]);

      await api().patch('/api/v1/me').set(auth(ada)).send({ isProfilePublic: false }).expect(200);
      expect((await feed(ben)).stories).toEqual([]);
    });
  });

  describe('web push', () => {
    it('pushes once per subscription in a burst, and only to who may see it', async () => {
      const ada = await register('wp_ada', 'Ada Lovelace');
      const ben = await register('wp_ben');
      const cal = await register('wp_cal');
      const list = await playlist(ada, 'Late Shows');
      const sends = jest
        .spyOn(webpush, 'sendNotification')
        .mockResolvedValue({ statusCode: 201, body: '', headers: {} });

      for (const [session, endpoint] of [
        [ben, 'https://push.example.test/ben'],
        [cal, 'https://push.example.test/cal'],
      ] as const) {
        await api()
          .post('/api/v1/push/subscriptions')
          .set(auth(session))
          .send({ endpoint, keys: { p256dh: 'BKey', auth: 'secret' } })
          .expect(200);
      }

      await subscribe(ben, 'playlist', list.id).expect(200);
      await subscribe(cal, 'playlist', list.id).expect(200);
      // Cal can't see a private playlist he isn't in.
      await api().patch(`/api/v1/playlists/${list.id}`).set(auth(ada)).send({ visibility: 'private' }).expect(200);
      await api().post('/api/v1/invites/accept').set(auth(ben)).send({ code: list.inviteCode }).expect(200);
      sends.mockClear();

      await addTitles(ada, list.id, [IMPOSSIBLE, GHOST_PROTOCOL]);

      expect(sends).toHaveBeenCalledTimes(1);
      expect(sends.mock.calls[0][0]).toEqual(expect.objectContaining({ endpoint: 'https://push.example.test/ben' }));
      expect(JSON.parse(sends.mock.calls[0][1] as string)).toEqual({
        title: 'Late Shows',
        body: 'Ada added Mission: Impossible - Ghost Protocol and Mission: Impossible to Late Shows',
        url: `/playlist/${list.id}`,
        tag: `updates-playlist-${list.id}`,
      });

      // A second change minutes later waits in the feed without another push.
      await addTitles(ada, list.id, [MADE_IN_LAGOS]);
      expect(sends).toHaveBeenCalledTimes(1);

      await sql(`UPDATE subscriptions SET last_pushed_at = now() - interval '11 minutes' WHERE user_id = $1`, [
        ben.user.id,
      ]);
      await api()
        .post(`/api/v1/playlists/${list.id}/items/remove`)
        .set(auth(ada))
        .send({ itemIds: [MADE_IN_LAGOS] })
        .expect(200);
      expect(sends).toHaveBeenCalledTimes(2);
      expect(JSON.parse(sends.mock.calls[1][1] as string).body).toBe('Ada took Made in Lagos out of Late Shows');

      // A failing push never fails the change.
      sends.mockRejectedValueOnce(new Error('push service down'));
      await sql(`UPDATE subscriptions SET last_pushed_at = NULL WHERE user_id = $1`, [ben.user.id]);
      await addTitles(ada, list.id, [MADE_IN_LAGOS]);
      sends.mockRestore();
    });
  });
});
