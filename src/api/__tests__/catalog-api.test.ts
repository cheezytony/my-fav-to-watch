import axios, { type AxiosInstance } from 'axios';
import { resetCatalogApiForTests, searchCatalogApi, toCatalogItem } from '@/api/catalog-api';

const RG = '5f2e7d4c-aaaa-4bbb-8ccc-ddddeeeeffff';

const FALLOUT = {
  id: 'tmm_353081',
  kind: 'movie',
  title: 'Mission: Impossible - Fallout',
  creator: 'Christopher McQuarrie',
  cast: ['Tom Cruise', 'Henry Cavill', 'Ving Rhames'],
  year: 2018,
  genres: ['Action'],
  detail: '2h 27m',
  imageUrl: 'https://image.tmdb.org/t/p/w342/AkJQpZp9WoNdj7pLYSj1L0RcMMN.jpg',
  source: 'tmdb',
};

const fakeClient = (get: jest.Mock): void => {
  jest.spyOn(axios, 'create').mockReturnValue({ get } as unknown as AxiosInstance);
};

afterEach(() => {
  delete process.env.EXPO_PUBLIC_CATALOG_API_URL;
  resetCatalogApiForTests();
  jest.restoreAllMocks();
});

describe('toCatalogItem', () => {
  it('keeps a valid result and gives it a generated cover to show while the image loads', () => {
    expect(toCatalogItem(FALLOUT)).toEqual(
      expect.objectContaining({
        id: 'tmm_353081',
        cast: ['Tom Cruise', 'Henry Cavill', 'Ving Rhames'],
        imageUrl: FALLOUT.imageUrl,
        palette: expect.any(Array),
        motif: expect.any(Number),
      }),
    );
  });

  it('accepts album art from the Cover Art Archive', () => {
    const imageUrl = `https://coverartarchive.org/release-group/${RG}/front-250`;

    expect(toCatalogItem({ id: `mba_${RG}`, kind: 'album', title: 'Made in Lagos', creator: 'Wizkid', year: 2020, imageUrl })?.imageUrl).toBe(imageUrl);
  });

  it('accepts iTunes albums and their artwork', () => {
    const imageUrl = 'https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/9c/49/25/9c4925d5/859775209480_cover.jpg/600x600bb.jpg';

    expect(toCatalogItem({ id: 'ita_1694222197', kind: 'album', title: 'Made in Lagos', creator: 'Wizkid', year: 2020, imageUrl })?.imageUrl).toBe(imageUrl);
  });

  it('drops images from any other host', () => {
    expect(toCatalogItem({ ...FALLOUT, imageUrl: 'https://tracker.example/pixel.gif' })).not.toHaveProperty('imageUrl');
    expect(toCatalogItem({ ...FALLOUT, imageUrl: 'http://image.tmdb.org/t/p/w342/a.jpg' })).not.toHaveProperty('imageUrl');
  });

  it.each([
    ['an unknown id shape', { ...FALLOUT, id: 'live_123' }],
    ['an unknown kind', { ...FALLOUT, kind: 'podcast' }],
    ['no title', { ...FALLOUT, title: '  ' }],
    ['no year', { ...FALLOUT, year: '2018' }],
    ['not an object', 'Fallout'],
  ])('rejects %s', (_label, raw) => {
    expect(toCatalogItem(raw)).toBeNull();
  });
});

describe('searchCatalogApi', () => {
  it('does nothing when no service is set up', async () => {
    const get = jest.fn();

    fakeClient(get);

    expect(await searchCatalogApi('fallout', 'all')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('skips one-letter queries', async () => {
    process.env.EXPO_PUBLIC_CATALOG_API_URL = 'http://localhost:3001/api/v1';
    const get = jest.fn();

    fakeClient(get);

    expect(await searchCatalogApi(' f ', 'all')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('asks the service and keeps only valid results', async () => {
    process.env.EXPO_PUBLIC_CATALOG_API_URL = 'http://localhost:3001/api/v1';
    const get = jest.fn().mockResolvedValue({
      data: { data: [FALLOUT, { id: 'bad' }], meta: { attribution: 'Film and show data from TMDB.' }, error: null },
    });

    fakeClient(get);

    const result = await searchCatalogApi(' fallout ', 'movie');

    expect(get).toHaveBeenCalledWith('/catalog/search', { params: { q: 'fallout', kind: 'movie', limit: 20 } });
    expect(result?.items.map((item) => item.id)).toEqual(['tmm_353081']);
    expect(result?.attribution).toBe('Film and show data from TMDB.');
  });

  it('returns null when the service fails, so search falls back', async () => {
    process.env.EXPO_PUBLIC_CATALOG_API_URL = 'http://localhost:3001/api/v1';
    fakeClient(jest.fn().mockRejectedValue(new Error('ECONNREFUSED')));

    expect(await searchCatalogApi('fallout', 'all')).toBeNull();
  });

  it('passes filters to the service and keeps a valid country', async () => {
    process.env.EXPO_PUBLIC_CATALOG_API_URL = 'http://localhost:3001/api/v1';
    const get = jest.fn().mockResolvedValue({
      data: { data: [{ ...FALLOUT, country: 'US' }], meta: null, error: null },
    });

    fakeClient(get);

    const result = await searchCatalogApi('fallout', 'movie', { yearFrom: 2010, yearTo: 2019, genre: 'Action', country: 'US' });

    expect(get).toHaveBeenCalledWith('/catalog/search', {
      params: { q: 'fallout', kind: 'movie', limit: 20, yearFrom: '2010', yearTo: '2019', genre: 'Action', country: 'US' },
    });
    expect(result?.items[0]?.country).toBe('US');
    expect(toCatalogItem({ ...FALLOUT, country: 'usa' })?.country).toBeUndefined();
  });
});
