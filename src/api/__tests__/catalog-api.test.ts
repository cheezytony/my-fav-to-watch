import { searchCatalogApi, toCatalogItem } from '@/api/catalog-api';
import { api } from '@/api/client';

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

afterEach(() => {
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

  it('keeps the anime flag on films and shows only', () => {
    expect(toCatalogItem({ ...FALLOUT, anime: true })).toEqual(expect.objectContaining({ anime: true }));
    expect(toCatalogItem(FALLOUT)).not.toHaveProperty('anime');
    expect(toCatalogItem({ ...FALLOUT, anime: 'yes' })).not.toHaveProperty('anime');
    expect(toCatalogItem({ ...FALLOUT, id: 'itt_1', kind: 'track', anime: true })).not.toHaveProperty('anime');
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
  it('sends nothing for an empty or one-letter query', async () => {
    const get = jest.spyOn(api, 'get');

    expect(await searchCatalogApi('', 'all')).toEqual({ items: [] });
    expect(await searchCatalogApi(' f ', 'all')).toEqual({ items: [] });
    expect(get).not.toHaveBeenCalled();
  });

  it('asks the API, keeps only valid results and lists each title once', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({
      data: { data: [FALLOUT, { id: 'bad' }, FALLOUT], meta: { attribution: 'Film and show data from TMDB.' }, error: null },
    });

    const result = await searchCatalogApi(' fallout ', 'movie');

    expect(get).toHaveBeenCalledWith('/catalog/search', expect.objectContaining({ params: { q: 'fallout', kind: 'movie', limit: 20 } }));
    expect(result.items.map((item) => item.id)).toEqual(['tmm_353081']);
    expect(result.attribution).toBe('Film and show data from TMDB.');
  });

  it('lets a failed request reach the caller', async () => {
    jest.spyOn(api, 'get').mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(searchCatalogApi('fallout', 'all')).rejects.toThrow('ECONNREFUSED');
  });

  it('passes filters to the API and keeps a valid country', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({
      data: { data: [{ ...FALLOUT, country: 'US' }], meta: null, error: null },
    });

    const result = await searchCatalogApi('fallout', 'movie', {
      years: [{ to: 1979 }, { from: 2010, to: 2019 }],
      genres: ['Action', 'Thriller'],
      countries: ['GB', 'US'],
    });

    expect(get).toHaveBeenCalledWith(
      '/catalog/search',
      expect.objectContaining({ params: { q: 'fallout', kind: 'movie', limit: 20, years: '-1979,2010-2019', genre: 'Action,Thriller', country: 'GB,US' } }),
    );
    expect(result.items[0]?.country).toBe('US');
    expect(toCatalogItem({ ...FALLOUT, country: 'usa' })?.country).toBeUndefined();
  });

  it('asks for the page after a cursor and passes on the next cursor', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({
      data: { data: [FALLOUT], meta: { nextCursor: 'm10.a5' }, error: null },
    });

    const result = await searchCatalogApi('fallout', 'all', {}, undefined, 'm5.a0');

    expect(get).toHaveBeenCalledWith('/catalog/search', expect.objectContaining({ params: { q: 'fallout', kind: 'all', limit: 20, cursor: 'm5.a0' } }));
    expect(result.nextCursor).toBe('m10.a5');
  });

  it('ignores a next cursor in a shape the API never sends', async () => {
    jest.spyOn(api, 'get').mockResolvedValue({
      data: { data: [FALLOUT], meta: { nextCursor: '../../admin' }, error: null },
    });

    expect((await searchCatalogApi('fallout', 'all')).nextCursor).toBeUndefined();
  });
});
