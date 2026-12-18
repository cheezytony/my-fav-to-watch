import type { UseQueryResult } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { CATALOG_API } from '@/api/catalog-api';
import { type CatalogFilters, genresFor } from '@/api/catalog-filters';
import { recallItems } from '@/api/item-memory';
import type { ApiError, MediaItem, MediaKind } from '@/types';
import { useCatalog } from './api/use-library';
import type { ApiResult } from './use-api-request';
import { useDebouncedValue } from './use-debounced-value';

type KindFilter = MediaKind | 'all';

export type CatalogSearchState = {
  query: string;
  onQuery: (query: string) => void;
  kind: KindFilter;
  onKind: (kind: KindFilter) => void;
  filters: CatalogFilters;
  onFilters: (filters: CatalogFilters) => void;
  catalog: UseQueryResult<ApiResult<MediaItem[]>, ApiError>;
  /** True until the query is long enough to search. */
  isIdle: boolean;
};

/** Drops a genre that the new kind doesn't offer, such as Jazz after switching to films. */
export const keepGenreFor = (filters: CatalogFilters, kind: KindFilter): CatalogFilters => {
  if (!filters.genre || genresFor(kind).includes(filters.genre)) {
    return filters;
  }

  const { genre: _dropped, ...rest } = filters;

  return rest;
};

/**
 * The search box, kind and filters a catalog picker needs, and the search they drive. Typing is
 * debounced; picking a kind or a filter searches at once.
 */
export const useCatalogSearch = (): CatalogSearchState => {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const [filters, setFilters] = useState<CatalogFilters>({});
  const debouncedQuery = useDebouncedValue(query);
  const catalog = useCatalog(debouncedQuery, kind, filters);

  const onKind = useCallback((next: KindFilter) => {
    setKind(next);
    setFilters((current) => keepGenreFor(current, next));
  }, []);

  return {
    query,
    onQuery: setQuery,
    kind,
    onKind,
    filters,
    onFilters: setFilters,
    catalog,
    isIdle: debouncedQuery.trim().length < CATALOG_API.minQueryLength,
  };
};

/** The titles a picker shows: what is already picked first, so it stays visible, then the results. */
export const usePickerItems = (results: MediaItem[], pickedIds: string[]): MediaItem[] =>
  useMemo(() => {
    const shown = new Set(results.map((item) => item.id));
    const picked = recallItems(pickedIds.filter((id) => !shown.has(id)));

    return [...picked, ...results];
  }, [results, pickedIds]);
