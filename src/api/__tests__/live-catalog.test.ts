import { connectLiveCatalog, matchScore, normalize, resetLiveCatalogForTests, searchKeys, searchLiveCatalog, toMediaItem } from '@/api/live-catalog';
import { createFakeLiveDb } from '@/test-utils/fake-live-db';

const doc = (id: string, data: Record<string, unknown>) => ({
  id,
  data: {
    ...data,
    keys: searchKeys([String(data.title), String(data.creator), String(data.album ?? ''), ...((data.cast as string[]) ?? [])]),
  },
});

const DOCS = [
  doc('movie-arrival-2016', { kind: 'movie', title: 'Arrival', creator: 'Denis Villeneuve', year: 2016, genres: ['Sci-fi'], cast: ['Amy Adams', 'Jeremy Renner'] }),
  doc('movie-amelie-2001', { kind: 'movie', title: 'Amélie', creator: 'Jean-Pierre Jeunet', year: 2001, genres: ['Romance'] }),
  doc('track-essence-2020', { kind: 'track', title: 'Essence', creator: 'Wizkid ft. Tems', year: 2020, album: 'Made in Lagos' }),
  doc('album-made-in-lagos-2020', { kind: 'album', title: 'Made in Lagos', creator: 'Wizkid', year: 2020 }),
  doc('movie-lagos-story-2010', { kind: 'movie', title: 'A Lagos Story', creator: 'Someone', year: 2010 }),
  doc('movie-mission-impossible-1996', { kind: 'movie', title: 'Mission: Impossible', creator: 'Brian De Palma', year: 1996, cast: ['Tom Cruise'] }),
  doc('movie-mission-impossible-fall-2018', { kind: 'movie', title: 'Mission: Impossible – Fallout', creator: 'Christopher McQuarrie', year: 2018, cast: ['Tom Cruise'] }),
];

afterEach(() => {
  resetLiveCatalogForTests();
  delete (globalThis as { claude?: unknown }).claude;
});

describe('normalize and searchKeys', () => {
  it('drops accents, case and punctuation', () => {
    expect(normalize('  Amélie: Le Fabuleux!  ')).toBe('amelie le fabuleux');
  });

  it('indexes the first three letters of each word, once each', () => {
    expect(searchKeys(['Made in Lagos', 'Wizkid'])).toEqual(['mad', 'in', 'lag', 'wiz']);
  });
});

describe('toMediaItem', () => {
  it('turns a stored document into a catalog item with a stable cover', () => {
    const item = toMediaItem('movie-arrival-2016', DOCS[0].data);

    expect(item).toEqual(expect.objectContaining({ id: 'live_movie-arrival-2016', kind: 'movie', title: 'Arrival', cast: ['Amy Adams', 'Jeremy Renner'], genres: ['Sci-fi'], detail: '' }));
    expect(toMediaItem('movie-arrival-2016', DOCS[0].data)?.palette).toEqual(item?.palette);
  });

  it('rejects malformed documents', () => {
    expect(toMediaItem('x', undefined)).toBeNull();
    expect(toMediaItem('x', { kind: 'podcast', title: 'A', creator: 'B', year: 2020 })).toBeNull();
    expect(toMediaItem('x', { kind: 'movie', title: '', creator: 'B', year: 2020 })).toBeNull();
    expect(toMediaItem('x', { kind: 'movie', title: 'A', creator: 'B', year: '2020' })).toBeNull();
  });
});

describe('matchScore', () => {
  it('counts exact words and forgives small typos', () => {
    const text = normalize('Mission: Impossible Tom Cruise');

    expect(matchScore(['mission', 'impossible'], text)).toBe(2);
    expect(matchScore(['mission', 'imposible'], text)).toBe(1);
    expect(matchScore(['misison', 'impossbile'], text)).toBe(0);
    expect(matchScore(['imposs'], text)).toBe(1);
  });

  it('keeps short words strict and rejects words that are too far off', () => {
    const text = normalize('Mission: Impossible Tom Cruise');

    expect(matchScore(['tim'], text)).toBeNull();
    expect(matchScore(['mission', 'improbable'], text)).toBeNull();
  });
});

describe('searchLiveCatalog', () => {
  it('finds titles despite a typo, newest first', async () => {
    const db = createFakeLiveDb(DOCS);

    expect((await searchLiveCatalog(db, 'mission imposible', 'all')).map((item) => item.title)).toEqual([
      'Mission: Impossible – Fallout',
      'Mission: Impossible',
    ]);
  });

  it('puts an exact title first', async () => {
    const db = createFakeLiveDb(DOCS);

    expect((await searchLiveCatalog(db, 'mission impossible', 'all')).map((item) => item.title)).toEqual([
      'Mission: Impossible',
      'Mission: Impossible – Fallout',
    ]);
  });

  it('tries the next word when the longest one is misspelled at its start', async () => {
    const db = createFakeLiveDb(DOCS);

    expect((await searchLiveCatalog(db, 'imossible fallout', 'movie')).map((item) => item.title)).toEqual(['Mission: Impossible – Fallout']);
    expect(db.queries).toHaveLength(2);
  });


  it('matches every typed word across title and credits, ignoring accents', async () => {
    const db = createFakeLiveDb(DOCS);

    expect((await searchLiveCatalog(db, 'amy adams', 'all')).map((item) => item.title)).toEqual(['Arrival']);
    expect((await searchLiveCatalog(db, 'amelie', 'movie')).map((item) => item.title)).toEqual(['Amélie']);
  });

  it('filters by kind and narrows the read with an index key', async () => {
    const db = createFakeLiveDb(DOCS);
    const tracks = await searchLiveCatalog(db, 'lagos', 'track');

    expect(tracks.map((item) => item.title)).toEqual(['Essence']);
    expect(db.queries.at(-1)).toEqual([
      { field: 'kind', op: '==', value: 'track' },
      { field: 'keys', op: 'array-contains', value: 'lag' },
    ]);
  });

  it('puts titles that start with the phrase first, then newer ones', async () => {
    const db = createFakeLiveDb(DOCS);
    const results = await searchLiveCatalog(db, 'lagos', 'all');

    expect(results.map((item) => item.title)).toEqual(['Essence', 'Made in Lagos', 'A Lagos Story']);
    expect((await searchLiveCatalog(db, 'made in', 'all')).map((item) => item.title)[0]).toBe('Made in Lagos');
  });
});

describe('connectLiveCatalog', () => {
  it('resolves null when the page has no host database', async () => {
    await expect(connectLiveCatalog(undefined)).resolves.toBeNull();
  });

  it('hands back the host database and only asks once', async () => {
    const db = createFakeLiveDb(DOCS);
    const use = jest.fn().mockResolvedValue(db);

    await expect(connectLiveCatalog({ use })).resolves.toBe(db);
    await connectLiveCatalog({ use });
    expect(use).toHaveBeenCalledTimes(1);
    expect(use).toHaveBeenCalledWith('db');
  });
});

describe('searchLiveCatalog filters', () => {
  const FILTER_DOCS = [
    doc('movie-king-of-boys-2018', { kind: 'movie', title: 'King of Boys', creator: 'Kemi Adetiba', year: 2018, genres: ['Crime', 'Drama'], country: 'NG' }),
    doc('movie-lionheart-2018', { kind: 'movie', title: 'Lionheart', creator: 'Genevieve Nnaji', year: 2018, genres: ['Comedy', 'Drama'], country: 'NG' }),
    doc('movie-aftersun-2022', { kind: 'movie', title: 'Aftersun', creator: 'Charlotte Wells', year: 2022, genres: ['Drama'], country: 'GB' }),
    doc('movie-bad-country-2022', { kind: 'movie', title: 'Odd One', creator: 'Someone', year: 2022, genres: ['Drama'], country: 'Nigeria' }),
  ];

  it('browses by filters alone, newest first', async () => {
    const db = createFakeLiveDb(FILTER_DOCS);

    expect((await searchLiveCatalog(db, '', 'movie', { country: 'NG' })).map((item) => item.title).sort()).toEqual(['King of Boys', 'Lionheart']);
    expect((await searchLiveCatalog(db, '', 'all', { yearFrom: 2020, genre: 'Drama' })).map((item) => item.title)).toEqual(['Aftersun', 'Odd One']);
  });

  it('combines filters with typed words and ignores a malformed country', async () => {
    const db = createFakeLiveDb(FILTER_DOCS);

    expect((await searchLiveCatalog(db, 'genevieve', 'movie', { country: 'NG', genre: 'Comedy' })).map((item) => item.title)).toEqual(['Lionheart']);
    expect(toMediaItem('movie-bad-country-2022', FILTER_DOCS[3].data)?.country).toBeUndefined();
  });
});

