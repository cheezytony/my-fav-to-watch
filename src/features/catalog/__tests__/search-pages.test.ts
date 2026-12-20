import { toCatalogItem } from '@/api/catalog-api';
import { joinSearchPages } from '@/features/catalog/search-pages';
import type { MediaItem } from '@/types';

const item = (id: string, title: string): MediaItem => {
  const parsed = toCatalogItem({ id, kind: 'movie', title, creator: 'Someone', year: 2001, genres: [], detail: '' });

  if (!parsed) {
    throw new Error(`bad fixture ${id}`);
  }

  return parsed;
};

const FALLOUT = item('tmm_353081', 'Mission: Impossible - Fallout');
const FIRST = item('tmm_954', 'Mission: Impossible');
const ROGUE = item('tmm_177677', 'Mission: Impossible - Rogue Nation');

describe('joinSearchPages', () => {
  it('lists every page in order, each title once', () => {
    const joined = joinSearchPages([
      { items: [FALLOUT, FIRST], attribution: 'Data from TMDB', nextCursor: 'm2' },
      { items: [FIRST, ROGUE] },
    ]);

    expect(joined.data.map((entry) => entry.id)).toEqual(['tmm_353081', 'tmm_954', 'tmm_177677']);
    expect(joined.meta).toEqual(
      expect.objectContaining({ page: 2, pageSize: 2, total: 3, totalPages: 2, source: 'api', attribution: 'Data from TMDB' }),
    );
  });

  it('counts one more page while the last page has a next cursor', () => {
    expect(joinSearchPages([{ items: [FALLOUT], nextCursor: 'm1' }]).meta?.totalPages).toBe(2);
  });

  it('gives an empty list for no pages', () => {
    expect(joinSearchPages([]).data).toEqual([]);
  });
});
