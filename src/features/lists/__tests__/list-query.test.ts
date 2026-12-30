import {
  activeFilterCount,
  applyListQuery,
  defaultQuery,
  facetsOf,
  flipOrder,
  isRankedView,
  libraryParams,
  type ListRow,
  matchesListFilters,
  matchesText,
  orderLabel,
  sortRows,
  tagsOf,
  toggleFilter,
  toggleYear,
  withSort,
} from '../list-query';
import type { MediaItem } from '@/types';

const item = (id: string, fields: Partial<MediaItem>): MediaItem => ({
  id,
  kind: 'movie',
  title: id,
  creator: '',
  year: 2000,
  genres: [],
  palette: ['#000000', '#ffffff'],
  motif: 0,
  detail: '',
  ...fields,
});

const rows: ListRow[] = [
  { item: item('a', { title: 'heat', year: 1995, genres: ['Crime'], country: 'US' }), rank: 0, addedAt: '2026-12-01T00:00:00Z', rating: 4, status: 'finished' },
  { item: item('b', { title: 'Amélie', year: 2001, genres: ['Comedy', 'Romance'], country: 'FR' }), rank: 1, addedAt: '2026-12-03T00:00:00Z', rating: 0, status: 'unwatched' },
  { item: item('c', { kind: 'album', title: 'Made in Lagos', year: 2020, genres: ['Afrobeats'], country: 'NG' }), rank: 2, addedAt: '2026-12-02T00:00:00Z', rating: 5, status: 'on-repeat' },
  { item: item('d', { title: 'Zodiac', year: 2007, genres: ['Crime'] }), rank: 3, addedAt: '2026-12-02T00:00:00Z', rating: 4 },
];

const ids = (list: ListRow[]): string[] => list.map((row) => row.item.id);

describe('sorting', () => {
  it('keeps a playlist in rank order by default', () => {
    expect(ids(applyListQuery(rows, defaultQuery('rank')))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(sortRows(rows, { sort: 'rank', order: 'desc' }))).toEqual(['d', 'c', 'b', 'a']);
  });

  it('sorts by date added, newest first, with ties keeping their rank', () => {
    expect(ids(sortRows(rows, { sort: 'added', order: 'desc' }))).toEqual(['b', 'c', 'd', 'a']);
    expect(ids(sortRows(rows, { sort: 'added', order: 'asc' }))).toEqual(['a', 'c', 'd', 'b']);
  });

  it('puts titles that are not rated last whichever way ratings run', () => {
    expect(ids(sortRows(rows, { sort: 'rating', order: 'desc' }))).toEqual(['c', 'a', 'd', 'b']);
    expect(ids(sortRows(rows, { sort: 'rating', order: 'asc' }))).toEqual(['a', 'd', 'c', 'b']);
  });

  it('sorts names without caring about capitals, and years', () => {
    expect(ids(sortRows(rows, { sort: 'title', order: 'asc' }))).toEqual(['b', 'a', 'c', 'd']);
    expect(ids(sortRows(rows, { sort: 'year', order: 'desc' }))).toEqual(['c', 'd', 'b', 'a']);
  });

  it('picks a sort with its own order, and flips the order when picked again', () => {
    const byName = withSort(defaultQuery('added'), 'title');

    expect(byName).toEqual({ sort: 'title', order: 'asc', filters: {} });
    expect(withSort(byName, 'title').order).toBe('desc');
    expect(flipOrder(byName).order).toBe('desc');
    expect(orderLabel(byName)).toBe('A to Z');
    expect(orderLabel(defaultQuery('added'))).toBe('Newest first');
  });
});

describe('filtering', () => {
  it('matches any value in a filter and every filter that is set', () => {
    const filters = { kinds: ['movie' as const], genres: ['Crime', 'Comedy'] };

    expect(ids(rows.filter((row) => matchesListFilters(row, filters)))).toEqual(['a', 'b', 'd']);
    expect(ids(rows.filter((row) => matchesListFilters(row, { ...filters, ratings: [4] })))).toEqual(['a', 'd']);
    expect(ids(rows.filter((row) => matchesListFilters(row, { ratings: [0] })))).toEqual(['b']);
    expect(ids(rows.filter((row) => matchesListFilters(row, { countries: ['US', 'NG'] })))).toEqual(['a', 'c']);
    expect(ids(rows.filter((row) => matchesListFilters(row, { years: [{ from: 2000, to: 2009 }, { to: 1979 }] })))).toEqual(['b', 'd']);
    expect(ids(rows.filter((row) => matchesListFilters(row, { statuses: ['finished', 'on-repeat'] })))).toEqual(['a', 'c']);
  });

  it('passes anime under Anime and under its own kind, and a kind and Anime together pass either', () => {
    const anime: ListRow[] = [
      { item: item('film', { kind: 'movie', anime: true }), rank: 0, addedAt: '', rating: 0 },
      { item: item('series', { kind: 'show', anime: true }), rank: 1, addedAt: '', rating: 0 },
      { item: item('plain', { kind: 'movie' }), rank: 2, addedAt: '', rating: 0 },
      { item: item('song', { kind: 'track' }), rank: 3, addedAt: '', rating: 0 },
    ];
    const pick = (kinds: NonNullable<Parameters<typeof matchesListFilters>[1]['kinds']>): string[] =>
      ids(anime.filter((row) => matchesListFilters(row, { kinds })));

    expect(pick(['anime'])).toEqual(['film', 'series']);
    expect(pick(['movie'])).toEqual(['film', 'plain']);
    expect(pick(['anime', 'track'])).toEqual(['film', 'series', 'song']);
    expect(libraryParams({ ...defaultQuery('added'), filters: { kinds: ['anime', 'show'] } })).toEqual(expect.objectContaining({ kind: 'anime,show' }));
  });

  it('toggles values in and out, sorted, and drops empty filters', () => {
    const once = toggleFilter({}, 'ratings', 4);
    const twice = toggleFilter(once, 'ratings', 2);

    expect(twice).toEqual({ ratings: [2, 4] });
    expect(toggleFilter(toggleFilter(twice, 'ratings', 2), 'ratings', 4)).toEqual({});
    expect(toggleYear(toggleYear({}, { from: 1990, to: 1999 }), { from: 1990, to: 1999 })).toEqual({});
    expect(activeFilterCount({ ...twice, genres: ['Crime'] })).toBe(3);
  });

  it('takes no more than ten values in one filter', () => {
    const full = Array.from({ length: 10 }, (_, index) => `G${index}`).reduce((filters, genre) => toggleFilter(filters, 'genres', genre), {});

    expect(toggleFilter(full, 'genres', 'One more')).toBe(full);
  });

  it('only lets a playlist be moved in its own order with nothing filtered', () => {
    expect(isRankedView(defaultQuery('rank'))).toBe(true);
    expect(isRankedView(defaultQuery('title'))).toBe(false);
    expect(isRankedView(flipOrder(defaultQuery('rank')))).toBe(false);
    expect(isRankedView({ ...defaultQuery('rank'), filters: { kinds: ['album'] } })).toBe(false);
  });
});

describe('library params', () => {
  it('sends the sort and each filter as a comma list', () => {
    expect(libraryParams(defaultQuery('added'))).toEqual({ sort: 'added', order: 'desc' });
    expect(libraryParams(defaultQuery('added'), '  made   in lagos ')).toEqual({ q: 'made in lagos', sort: 'added', order: 'desc' });
    expect(libraryParams(defaultQuery('added'), '   ')).toEqual({ sort: 'added', order: 'desc' });
    expect(libraryParams(defaultQuery('added'), 'x'.repeat(150)).q).toHaveLength(100);
    expect(
      libraryParams({
        sort: 'rating',
        order: 'asc',
        filters: {
          kinds: ['album', 'movie'],
          statuses: ['finished'],
          ratings: [0, 5],
          years: [{ from: 1990, to: 1999 }, { to: 1979 }, { from: 2018, to: 2018 }],
          genres: ['Drama', 'R&B'],
          countries: ['GB', 'NG'],
        },
      }),
    ).toEqual({
      sort: 'rating',
      order: 'asc',
      kind: 'album,movie',
      status: 'finished',
      rating: '0,5',
      years: '1990-1999,-1979,2018',
      genre: 'Drama,R&B',
      country: 'GB,NG',
    });
  });
});

it('collects the genres and countries a list has, A to Z', () => {
  expect(facetsOf(rows.map((row) => row.item))).toEqual({
    genres: ['Afrobeats', 'Comedy', 'Crime', 'Romance'],
    countries: ['FR', 'NG', 'US'],
  });
});

describe('popularity, tags and text search', () => {
  const credits: ListRow[] = [
    { ...rows[0], popularity: 12, tags: ['Director', 'Writer'] },
    { ...rows[1], popularity: 80, tags: ['Producer'] },
    { ...rows[3], tags: ['Director'] },
  ];

  it('puts the most popular first and rows with no popularity last either way', () => {
    expect(ids(sortRows(credits, { sort: 'popular', order: 'desc' }))).toEqual(['b', 'a', 'd']);
    expect(ids(sortRows(credits, { sort: 'popular', order: 'asc' }))).toEqual(['a', 'b', 'd']);
    expect(orderLabel({ sort: 'popular', order: 'desc' })).toBe('Most popular first');
  });

  it('keeps rows with any picked tag, and counts tags as filters', () => {
    expect(ids(applyListQuery(credits, { ...defaultQuery('popular'), filters: { tags: ['Director'] } }))).toEqual(['a', 'd']);
    expect(ids(applyListQuery(credits, { ...defaultQuery('popular'), filters: { tags: ['Writer', 'Producer'] } }))).toEqual(['b', 'a']);
    expect(activeFilterCount({ tags: ['Director'], genres: ['Crime'] })).toBe(2);
  });

  it('never sends a popularity sort or tags to the library service', () => {
    expect(libraryParams({ sort: 'popular', order: 'desc', filters: { tags: ['Director'] } })).toEqual({ sort: 'added', order: 'desc' });
  });

  it('matches every word typed, ignoring case and accents', () => {
    expect(matchesText('', ['Heat'])).toBe(true);
    expect(matchesText('amelie', ['Amélie'])).toBe(true);
    expect(matchesText('cobb incep', ['Inception', 'as Dom Cobb'])).toBe(true);
    expect(matchesText('cobb heat', ['Inception', 'as Dom Cobb'])).toBe(false);
    expect(matchesText('  ', [undefined])).toBe(true);
  });

  it('lists the tags in the order first seen', () => {
    expect(tagsOf(credits)).toEqual(['Director', 'Writer', 'Producer']);
  });
});
