import type { PersonCredit } from '@/api/browse-api';
import { defaultQuery } from '@/features/lists/list-query';
import type { MediaItem } from '@/types';
import { artistRows, isNarrowed, personRows, portfolioFacets, queryPortfolio } from '../portfolio';

const item = (id: string, fields: Partial<MediaItem> = {}): MediaItem => ({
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

const credit = (id: string, role: string, popularity: number, fields: Partial<MediaItem> = {}): PersonCredit => ({
  item: item(id, fields),
  role,
  popularity,
});

describe('a person’s credits', () => {
  const crew = [
    credit('Inception', 'Director, Writer', 90, { year: 2010, genres: ['Action', 'Science Fiction'], country: 'GB' }),
    credit('Memento', 'Director', 40, { year: 2000, genres: ['Mystery', 'Thriller'], country: 'US' }),
    credit('Westworld', 'Executive Producer', 70, { kind: 'show', year: 2016, genres: ['Drama'], country: 'US' }),
  ];

  it('tags crew credits with each job, and acting credits with none', () => {
    expect(personRows(crew, true).map((row) => row.tags)).toEqual([['Director', 'Writer'], ['Director'], ['Executive Producer']]);
    expect(personRows(crew, false).every((row) => row.tags === undefined)).toBe(true);
    expect(portfolioFacets(personRows(crew, true)).tags).toEqual(['Director', 'Writer', 'Executive Producer']);
  });

  it('searches titles and roles, then filters and sorts', () => {
    const rows = personRows(crew, true);

    expect(queryPortfolio(rows, defaultQuery('popular'), '').map((row) => row.item.id)).toEqual(['Inception', 'Westworld', 'Memento']);
    expect(queryPortfolio(rows, defaultQuery('year'), 'director').map((row) => row.item.id)).toEqual(['Inception', 'Memento']);
    expect(queryPortfolio(rows, { ...defaultQuery('title'), filters: { kinds: ['movie'], genres: ['Thriller', 'Action'] } }, '').map((row) => row.item.id)).toEqual([
      'Inception',
      'Memento',
    ]);
    expect(queryPortfolio(rows, { ...defaultQuery('popular'), filters: { tags: ['Writer'] } }, '').map((row) => row.item.id)).toEqual(['Inception']);
  });
});

describe('an artist’s releases', () => {
  const page = {
    albums: [item('Made in Lagos', { kind: 'album', year: 2020, genres: ['Afrobeats'] }), item('Ayo', { kind: 'album', year: 2014 })],
    eps: [item('Morayo', { kind: 'album', year: 2024 })],
    singles: [item('Joro', { kind: 'album', year: 2019, genres: ['Afrobeats'] })],
  };

  it('tags each release with its type and keeps the page order as the rank', () => {
    const rows = artistRows(page);

    expect(rows.map((row) => [row.item.id, row.tags?.[0], row.rank])).toEqual([
      ['Made in Lagos', 'Albums', 0],
      ['Ayo', 'Albums', 1],
      ['Morayo', 'EPs', 2],
      ['Joro', 'Singles', 3],
    ]);
  });

  it('filters by type, decade and genre', () => {
    const rows = artistRows(page);

    expect(queryPortfolio(rows, { ...defaultQuery('year'), filters: { tags: ['Albums', 'Singles'], genres: ['Afrobeats'] } }, '').map((row) => row.item.id)).toEqual([
      'Made in Lagos',
      'Joro',
    ]);
    expect(queryPortfolio(rows, { ...defaultQuery('year'), filters: { years: [{ from: 2010, to: 2019 }] } }, '').map((row) => row.item.id)).toEqual(['Joro', 'Ayo']);
  });

  it('knows when the search or a filter leaves something out', () => {
    expect(isNarrowed(defaultQuery('year'), ' ')).toBe(false);
    expect(isNarrowed(defaultQuery('year'), 'lagos')).toBe(true);
    expect(isNarrowed({ ...defaultQuery('year'), filters: { tags: ['EPs'] } }, '')).toBe(true);
  });
});
