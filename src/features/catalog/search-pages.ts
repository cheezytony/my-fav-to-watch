import type { UseQueryResult } from '@tanstack/react-query';
import { type CatalogSearchPage, uniqueById } from '@/api/catalog-api';
import type { ApiResult } from '@/hooks/use-api-request';
import type { ApiError, MediaItem } from '@/types';

/**
 * What a catalog picker needs from a search: the titles so far, its state, and a way to load the
 * next page. Suggestions have one page, so they fit with hasMore false.
 */
export type CatalogResults = {
  data: ApiResult<MediaItem[]> | undefined;
  isLoading: boolean;
  /** The first page failed. A later page failing keeps what loaded and sets loadMoreFailed instead. */
  isError: boolean;
  isSuccess: boolean;
  error: ApiError | null;
  refetch: () => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMoreFailed: boolean;
  loadMore: () => void;
};

/** Every page so far as one list, each title once, in the order the pages came. */
export const joinSearchPages = (pages: readonly CatalogSearchPage[]): ApiResult<MediaItem[]> => {
  const items = uniqueById(pages.flatMap((page) => page.items));
  const attribution = pages.find((page) => page.attribution)?.attribution;
  const hasMore = Boolean(pages.at(-1)?.nextCursor);

  return {
    data: items,
    meta: {
      page: pages.length,
      pageSize: pages[0]?.items.length ?? 0,
      total: items.length,
      totalPages: pages.length + (hasMore ? 1 : 0),
      source: 'api',
      ...(attribution ? { attribution } : {}),
    },
  };
};

/** A one-page query, such as suggestions, in the shape a picker takes. */
export const singlePageResults = (query: UseQueryResult<ApiResult<MediaItem[]>, ApiError>): CatalogResults => ({
  data: query.data,
  isLoading: query.isLoading,
  isError: query.isError,
  isSuccess: query.isSuccess,
  error: query.error,
  refetch: () => void query.refetch(),
  hasMore: false,
  isLoadingMore: false,
  loadMoreFailed: false,
  loadMore: () => undefined,
});
