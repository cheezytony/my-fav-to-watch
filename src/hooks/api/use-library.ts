import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query';
import { type CatalogFilters, filterParams } from '@/api/catalog-filters';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, EntryStatus, LibraryEntry, MediaItem, MediaKind } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';

type KindFilter = MediaKind | 'all';

export const useLibrary = (kind: KindFilter): UseQueryResult<ApiResult<LibraryEntry[]>, ApiError> =>
  useApiRequest<LibraryEntry[]>({ key: QUERY_KEYS.library.list({ kind }), url: '/library', params: { kind, pageSize: 100 } });

export const useLibraryEntry = (id: string): UseQueryResult<ApiResult<LibraryEntry>, ApiError> =>
  useApiRequest<LibraryEntry>({ key: QUERY_KEYS.library.entry(id), url: `/library/${id}`, enabled: id.length > 0 });

export const useCatalog = (q: string, kind: KindFilter, filters: CatalogFilters = {}): UseQueryResult<ApiResult<MediaItem[]>, ApiError> =>
  useApiRequest<MediaItem[]>({
    key: QUERY_KEYS.catalog({ q, kind, filters }),
    url: '/catalog',
    params: { q, kind, pageSize: 60, ...filterParams(filters) },
  });

export type NewEntryInput = {
  itemId: string;
  status: EntryStatus;
  rating: number;
  note: string;
  isPublic: boolean;
};

export const useAddEntry = (): UseMutationResult<LibraryEntry, ApiError, NewEntryInput> =>
  useApiMutation<NewEntryInput, LibraryEntry>({
    method: 'post',
    url: '/library',
    invalidates: [QUERY_KEYS.library.all, QUERY_KEYS.profile.all],
  });

export type EntryUpdate = Partial<Omit<NewEntryInput, 'itemId'>> & { id: string };

export const useUpdateEntry = (): UseMutationResult<LibraryEntry, ApiError, EntryUpdate> =>
  useApiMutation<EntryUpdate, LibraryEntry>({
    method: 'patch',
    url: ({ id }) => `/library/${id}`,
    body: ({ id: _id, ...rest }) => rest,
    invalidates: [QUERY_KEYS.library.all, QUERY_KEYS.profile.all],
  });

export const useRemoveEntry = (): UseMutationResult<{ id: string }, ApiError, string> =>
  useApiMutation<string, { id: string }>({
    method: 'delete',
    url: (id) => `/library/${id}`,
    invalidates: [QUERY_KEYS.library.all, QUERY_KEYS.profile.all],
  });
