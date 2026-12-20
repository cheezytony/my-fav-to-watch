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
  orderLabel,
  sortRows,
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
