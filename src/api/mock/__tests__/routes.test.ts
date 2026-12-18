import type { AxiosError } from 'axios';
import { api } from '@/api/client';
import * as catalogApi from '@/api/catalog-api';
import { resetLiveCatalogForTests, searchKeys } from '@/api/live-catalog';
import { setTokens } from '@/api/token-store';
import type { ApiEnvelope, JoinTarget, MediaItem, Playlist, PublicProfile } from '@/types';
import { createFakeLiveDb } from '@/test-utils/fake-live-db';
import { createSeedState, setDbForTests } from '../db';

type Session = { token: string; refreshToken: string; user: { id: string; handle: string } };

const register = async (handle: string): Promise<Session> => {
  const response = await api.post<ApiEnvelope<Session>>('/auth/register', {
    name: 'Ada Obi',
    handle,
    email: `${handle}@example.com`,
    favoriteGenres: ['Drama'],
    starterItemIds: [],
  });
  const session = response.data.data as Session;

  setTokens({ token: session.token, refreshToken: session.refreshToken });

  return session;
};

const errorOf = async (request: Promise<unknown>): Promise<AxiosError<ApiEnvelope<null>>> => {
  try {
    await request;
  } catch (error) {
    return error as AxiosError<ApiEnvelope<null>>;
  }

  throw new Error('Expected the request to fail');
};

const liveDoc = (id: string, data: Record<string, unknown>) => ({
  id,
  data: { ...data, keys: searchKeys([String(data.title), String(data.creator), ...((data.cast as string[]) ?? [])]) },
});

afterEach(() => {
  resetLiveCatalogForTests();
  delete (globalThis as { claude?: unknown }).claude;
});

beforeEach(() => {
  setDbForTests(createSeedState());
  setTokens({ token: null, refreshToken: null });
});

describe('mock API', () => {
  it('wraps responses in the data, meta, error envelope', async () => {
    await register('ada.watches');

    const response = await api.get<ApiEnvelope<unknown>>('/me');

    expect(response.data).toEqual(expect.objectContaining({ meta: null, error: null }));
    expect(response.data.data).toEqual(expect.objectContaining({ handle: 'ada.watches' }));
  });

  it('refuses a handle that is already taken, naming the field', async () => {
    await register('ada.watches');

    const error = await errorOf(register('ada.watches'));

    expect(error.response?.status).toBe(409);
    expect(error.response?.data.error).toEqual(expect.objectContaining({ code: 'HANDLE_TAKEN', details: { handle: 'That handle is taken.' } }));
  });

  it('resolves an invite code, then joins the playlist with it', async () => {
    const { user } = await register('ada.watches');

    const resolved = await api.post<ApiEnvelope<JoinTarget>>('/invites/resolve', { code: 'frdymvie' });

    expect(resolved.data.data).toEqual(expect.objectContaining({ type: 'playlist', alreadyMember: false }));

    await api.post('/invites/accept', { code: 'FRDY-MVIE' });

    const playlist = await api.get<ApiEnvelope<Playlist>>(`/playlists/${resolved.data.data?.id ?? ''}`);

    expect(playlist.data.data?.members.map((member) => member.id)).toContain(user.id);
  });

  it('tells the user when a code matches nothing', async () => {
    await register('ada.watches');

    const error = await errorOf(api.post('/invites/resolve', { code: 'NOPE-NOPE' }));

    expect(error.response?.status).toBe(404);
    expect(error.response?.data.error?.code).toBe('INVALID_CODE');
  });

  it('only shows public playlists on a profile', async () => {
    await register('ada.watches');
    await api.post('/playlists', { title: 'Out loud', visibility: 'public' });
    await api.post('/playlists', { title: 'Just me', visibility: 'private' });
    setTokens({ token: null, refreshToken: null });

    const profile = await api.get<ApiEnvelope<PublicProfile>>('/users/ada.watches');

    expect(profile.data.data?.playlists.map((playlist) => playlist.title)).toEqual(['Out loud']);
  });

  it('needs a session for private data', async () => {
    const error = await errorOf(api.get('/library'));

    expect(error.response?.status).toBe(401);
  });

  it('finds catalog titles by lead actor and by album', async () => {
    await register('ada.search');
    const byActor = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'amy adams' } });
    const byAlbum = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'rumours', kind: 'track' } });

    expect(byActor.data.data?.map((item) => item.title)).toEqual(['Arrival']);
    expect(byAlbum.data.data?.map((item) => item.title)).toEqual(['Dreams']);
  });
  it('searches the live catalog when the page has one, and lets you add what it finds', async () => {
    const live = createFakeLiveDb([
      liveDoc('movie-arrival-2016', { kind: 'movie', title: 'Arrival', creator: 'Denis Villeneuve', year: 2016, cast: ['Amy Adams', 'Jeremy Renner'] }),
      liveDoc('movie-aftersun-2022', { kind: 'movie', title: 'Aftersun', creator: 'Charlotte Wells', year: 2022, cast: ['Paul Mescal', 'Frankie Corio'] }),
    ]);

    (globalThis as { claude?: unknown }).claude = { use: async () => live };
    await register('ada.live');

    const found = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'paul mescal' } });
    const aftersun = found.data.data?.[0];

    expect(found.data.meta).toEqual(expect.objectContaining({ source: 'live' }));
    expect(aftersun).toEqual(expect.objectContaining({ id: 'live_movie-aftersun-2022', title: 'Aftersun', cast: ['Paul Mescal', 'Frankie Corio'] }));

    const added = await api.post<ApiEnvelope<{ item: MediaItem }>>('/library', { itemId: aftersun?.id });

    expect(added.status).toBe(201);
    expect(added.data.data?.item.title).toBe('Aftersun');

    const arrival = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'arrival' } });
    const local = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: '' } });

    expect(arrival.data.data?.map((item) => item.id)).toEqual([expect.not.stringMatching(/^live_/)]);
    expect(local.data.data?.filter((item) => item.title === 'Arrival')).toHaveLength(1);
  });

  it('uses the catalog service first, and lets you add what it finds', async () => {
    const fallout = catalogApi.toCatalogItem({
      id: 'tmm_353081',
      kind: 'movie',
      title: 'Mission: Impossible - Fallout',
      creator: 'Christopher McQuarrie',
      cast: ['Tom Cruise', 'Henry Cavill'],
      year: 2018,
      genres: ['Action'],
      detail: '2h 27m',
      imageUrl: 'https://image.tmdb.org/t/p/w342/AkJQpZp9WoNdj7pLYSj1L0RcMMN.jpg',
    });
    const search = jest
      .spyOn(catalogApi, 'searchCatalogApi')
      .mockResolvedValue({ items: fallout ? [fallout] : [], attribution: 'Film and show data from TMDB.' });

    await register('ada.api');

    const found = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'fallout', kind: 'movie' } });

    expect(search).toHaveBeenCalledWith('fallout', 'movie', {});
    expect(found.data.meta).toEqual(expect.objectContaining({ source: 'api', attribution: 'Film and show data from TMDB.' }));
    expect(found.data.data?.map((item) => item.id)).toEqual(['tmm_353081']);

    const added = await api.post<ApiEnvelope<{ item: MediaItem }>>('/library', { itemId: 'tmm_353081' });

    expect(added.status).toBe(201);
    expect(added.data.data?.item).toEqual(expect.objectContaining({ title: 'Mission: Impossible - Fallout', imageUrl: expect.stringContaining('image.tmdb.org') }));
    search.mockRestore();
  });

  it('lists a title once when two service results match the same built-in title', async () => {
    const edition = (id: string) =>
      catalogApi.toCatalogItem({ id, kind: 'movie', title: 'Arrival', creator: 'Denis Villeneuve', year: 2016, genres: ['Sci-fi'], detail: '1h 56m' });
    const items = [edition('tmm_329865'), edition('tmm_999001')].filter((item): item is MediaItem => item !== null);
    const search = jest.spyOn(catalogApi, 'searchCatalogApi').mockResolvedValue({ items });

    const found = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'arrival', kind: 'movie' } });

    expect(found.data.data?.filter((item) => item.title === 'Arrival')).toHaveLength(1);
    search.mockRestore();
  });

  it('falls back to the built-in catalog when the live one fails', async () => {
    (globalThis as { claude?: unknown }).claude = { use: async () => ({ collection: () => { throw new Error('offline'); } }) };
    await register('ada.offline');

    const response = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'arrival' } });

    expect(response.data.meta).toEqual(expect.objectContaining({ source: 'local' }));
    expect(response.data.data?.map((item) => item.title)).toEqual(['Arrival']);
  });

  it('forgives a typo in the built-in catalog too', async () => {
    await register('ada.typo');

    const response = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'arival' } });

    expect(response.data.data?.map((item) => item.title)).toContain('Arrival');
  });

  it('filters search by year, genre and country of origin', async () => {
    await register('ada.filters');

    const nigerian = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: '', kind: 'track', country: 'NG' } });
    const seventies = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: '', kind: 'album', yearFrom: '1970', yearTo: '1979' } });
    const romance = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'portrait', genre: 'Romance', country: 'FR' } });
    const noMatch = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'arrival', yearFrom: '2020' } });

    expect(nigerian.data.data?.map((item) => item.title).sort()).toEqual(['Calm Down', 'Essence', 'Unavailable']);
    expect(seventies.data.data?.map((item) => item.title)).toEqual(['Rumours']);
    expect(romance.data.data?.map((item) => item.title)).toEqual(['Portrait of a Lady on Fire']);
    expect(noMatch.data.data).toEqual([]);
  });

  it('ignores malformed filters', async () => {
    await register('ada.badfilters');

    const response = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: 'arrival', yearFrom: 'soon', country: 'nigeria' } });

    expect(response.data.data?.map((item) => item.title)).toEqual(['Arrival']);
  });

  it('browses the live catalog by filters alone and passes them to the catalog service', async () => {
    const live = createFakeLiveDb([
      liveDoc('movie-king-of-boys-2018', { kind: 'movie', title: 'King of Boys', creator: 'Kemi Adetiba', year: 2018, genres: ['Crime'], country: 'NG' }),
      liveDoc('movie-aftersun-2022', { kind: 'movie', title: 'Aftersun', creator: 'Charlotte Wells', year: 2022, genres: ['Drama'], country: 'GB' }),
    ]);
    const search = jest.spyOn(catalogApi, 'searchCatalogApi').mockResolvedValue(null);

    (globalThis as { claude?: unknown }).claude = { use: async () => live };
    await register('ada.livefilters');

    const browse = await api.get<ApiEnvelope<MediaItem[]>>('/catalog', { params: { q: '', country: 'NG' } });

    expect(search).not.toHaveBeenCalled();
    expect(browse.data.meta).toEqual(expect.objectContaining({ source: 'live' }));
    expect(browse.data.data?.map((item) => item.title)).toEqual(['King of Boys']);
    expect(browse.data.data?.[0]?.country).toBe('NG');

    await api.get('/catalog', { params: { q: 'king', genre: 'Crime', yearFrom: '2010', yearTo: '2019' } });

    expect(search).toHaveBeenCalledWith('king', 'all', { yearFrom: 2010, yearTo: 2019, genre: 'Crime' });
    search.mockRestore();
  });
});
