import type { ArtistPage, PersonCredit } from '@/api/browse-api';
import {
  applyListQuery,
  facetsOf,
  hasListFilters,
  type ListFacets,
  type ListQuery,
  type ListRow,
  type ListSort,
  matchesText,
  tagsOf,
} from '@/features/lists/list-query';
import type { MediaCategory, MediaItem } from '@/types';

/** One row of a person's or artist's work, with what the search box looks in. */
export type PortfolioRow = ListRow & { role: string };

export const PERSON_SORTS: ListSort[] = ['popular', 'year', 'title'];

export const ARTIST_SORTS: ListSort[] = ['year', 'title'];

/** Films and shows, the only types on a person's page, and anime among them, for voice actors and anime crews. */
export const PERSON_KINDS: MediaCategory[] = ['movie', 'show', 'anime'];

/** The release types on an artist's page, in the order the page lists them. */
export const RELEASE_TYPES = ['Albums', 'EPs', 'Singles'] as const;

export type ReleaseType = (typeof RELEASE_TYPES)[number];

/**
 * A person's credits as rows, in the service's order (most popular first). Crew credits are tagged
 * with each job, so "Director, Writer" can be found under either.
 */
export const personRows = (credits: PersonCredit[], tagJobs: boolean): PortfolioRow[] =>
  credits.map((credit, rank) => ({
    item: credit.item,
    rank,
    addedAt: '',
    rating: 0,
    popularity: credit.popularity,
    role: credit.role,
    ...(tagJobs && credit.role ? { tags: credit.role.split(', ').filter(Boolean) } : {}),
  }));

/** An artist's releases as rows, each tagged with its release type. */
export const artistRows = (page: Pick<ArtistPage, 'albums' | 'eps' | 'singles'>): PortfolioRow[] => {
  const byType: [ReleaseType, MediaItem[]][] = [
    ['Albums', page.albums],
    ['EPs', page.eps],
    ['Singles', page.singles],
  ];

  return byType
    .flatMap(([type, items]) => items.map((item) => ({ item, type })))
    .map(({ item, type }, rank) => ({ item, rank, addedAt: '', rating: 0, role: item.creator, tags: [type] }));
};

/** The genres, countries and tags in the rows, for the filter chips. */
export const portfolioFacets = (rows: readonly PortfolioRow[]): ListFacets => ({
  ...facetsOf(rows.map((row) => row.item)),
  tags: tagsOf(rows),
});

/**
 * The rows that match the search and the filters, sorted. The search looks in the title, the role
 * ("as Dom Cobb", "Director") or the release's artist, and the album a track is on.
 */
export const queryPortfolio = (rows: readonly PortfolioRow[], query: ListQuery, search: string): PortfolioRow[] =>
  applyListQuery(
    rows.filter((row) => matchesText(search, [row.item.title, row.role, row.item.album])),
    query,
  ) as PortfolioRow[];

/** True when the search or any filter leaves something out. */
export const isNarrowed = (query: ListQuery, search: string): boolean =>
  search.trim().length > 0 || hasListFilters(query.filters);
