import { type CatalogFilters, tidyFilters, type YearSpan } from '../catalog-filters.js';
import type { SearchCatalogQueryDto } from './search-catalog.query.js';
import { parseYearSpan } from './year-spans.js';

/** The filters a validated search query asks for: its year spans, with yearFrom and yearTo as one more, its genres and its countries. */
export const searchFilters = ({
  years = [],
  yearFrom,
  yearTo,
  genre,
  country,
}: SearchCatalogQueryDto): CatalogFilters => {
  const spans = years.map(parseYearSpan).filter((span): span is YearSpan => span !== null);
  const legacy = yearFrom !== undefined || yearTo !== undefined ? [{ from: yearFrom, to: yearTo }] : [];

  return tidyFilters({ years: [...spans, ...legacy], genres: genre, countries: country });
};
