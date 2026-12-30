import type { CatalogCategory } from '../../catalog/catalog-item.js';
import type { YearSpan } from '../../catalog/catalog-filters.js';
import { parseYearSpan } from '../../catalog/dto/year-spans.js';
import { DEFAULT_ORDER, type LibraryFilters, type LibraryListQuery } from '../library-query.js';
import type { LibraryQueryDto } from './library.dto.js';

const sortedUnique = <T>(values: T[], compare: (a: T, b: T) => number): T[] => [...new Set(values)].sort(compare);

const byText = (a: string, b: string): number => a.localeCompare(b);

/** The filters and order a validated library query asks for. Empty lists are left out, and "all" means every kind. */
export const libraryListQuery = ({
  kind = [],
  status = [],
  rating = [],
  years = [],
  genre = [],
  country = [],
  q = '',
  sort = 'added',
  order,
}: LibraryQueryDto): LibraryListQuery => {
  const kinds = kind.includes('all') ? [] : sortedUnique(kind as CatalogCategory[], byText);
  const spans = years.map(parseYearSpan).filter((span): span is YearSpan => span !== null);
  const filters: LibraryFilters = {
    ...(kinds.length ? { kinds } : {}),
    ...(status.length ? { statuses: sortedUnique(status, byText) } : {}),
    ...(rating.length ? { ratings: sortedUnique(rating.map(Number), (a, b) => a - b) } : {}),
    ...(spans.length ? { years: spans } : {}),
    ...(genre.length ? { genres: sortedUnique(genre, byText) } : {}),
    ...(country.length ? { countries: sortedUnique(country, byText) } : {}),
  };

  return { filters, q: q.replace(/\s+/g, ' ').trim(), sort, order: order ?? DEFAULT_ORDER[sort] };
};
