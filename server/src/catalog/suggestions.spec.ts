import type { CatalogItem } from './catalog-item.js';
import { interleave, preferGenres } from './suggestions.js';

const item = (id: string, genres: string[] = []): CatalogItem =>
  ({ id, kind: 'movie', title: id, creator: '', year: 2020, genres, detail: '', source: 'tmdb' }) as CatalogItem;

describe('suggestions', () => {
  it('puts titles in a wanted genre first and keeps the order otherwise', () => {
    const items = [item('a', ['Comedy']), item('b', ['Science Fiction']), item('c', ['Drama']), item('d', ['Sci-fi'])];

    expect(preferGenres(items, ['Sci-fi', 'Drama']).map(({ id }) => id)).toEqual(['b', 'c', 'd', 'a']);
    expect(preferGenres(items, []).map(({ id }) => id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('takes one from each list in turn', () => {
    const mixed = interleave([[item('m1'), item('m2'), item('m3')], [item('a1')], [item('s1'), item('s2')]]);

    expect(mixed.map(({ id }) => id)).toEqual(['m1', 'a1', 's1', 'm2', 's2', 'm3']);
  });
});
