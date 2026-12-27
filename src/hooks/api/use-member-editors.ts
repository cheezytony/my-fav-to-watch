import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { api, toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/api/query-keys';
import { type Editable, withEditor } from '@/features/members/editors';
import type { ApiEnvelope, ApiError, Group, Playlist } from '@/types';
import type { ApiResult } from '../use-api-request';
import { type UndoableMutationResult, useUndoableMutation } from '../use-undoable-mutation';

export type SetEditorInput = { id: string; memberId: string; canEdit: boolean };

type SetEditorContext<T> = { previous: ApiResult<T> | undefined };

type Options = {
  path: 'playlists' | 'groups';
  detailKey: (id: string) => QueryKey;
  /** Lists that show who can edit, refreshed once the server answers. */
  alsoRefresh: QueryKey[];
};

/**
 * The owner lets a member edit, or takes it away. The switch moves at once and goes back if the
 * server refuses.
 */
const useSetEditor = <T extends Editable>({ path, detailKey, alsoRefresh }: Options): UndoableMutationResult<T, SetEditorInput, SetEditorContext<T>> => {
  const queryClient = useQueryClient();

  return useUndoableMutation<T, SetEditorInput, SetEditorContext<T>>({
    undo: ({ id, memberId, canEdit }) => {
      const member = queryClient.getQueryData<ApiResult<T>>(detailKey(id))?.data.members.find((candidate) => candidate.id === memberId) as { name?: string } | undefined;
      const name = member?.name ?? 'They';

      return { done: canEdit ? `${name} can edit` : `${name} can only view`, failed: 'Couldn’t change that' };
    },
    revert: async ({ id, memberId, canEdit }) => {
      try {
        await api.patch(`/${path}/${id}/members/${memberId}`, { canEdit: !canEdit });
      } catch (error) {
        throw toApiError(error);
      }
    },
    mutationFn: async ({ id, memberId, canEdit }) => {
      try {
        const response = await api.patch<ApiEnvelope<T>>(`/${path}/${id}/members/${memberId}`, { canEdit });

        return response.data.data as T;
      } catch (error) {
        throw toApiError(error);
      }
    },
    onMutate: async ({ id, memberId, canEdit }) => {
      const key = detailKey(id);

      await queryClient.cancelQueries({ queryKey: key });

      const previous = queryClient.getQueryData<ApiResult<T>>(key);

      if (previous) {
        queryClient.setQueryData<ApiResult<T>>(key, { ...previous, data: withEditor(previous.data, memberId, canEdit) });
      }

      return { previous };
    },
    onError: (_error, { id }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(detailKey(id), context.previous);
      }
    },
    onSuccess: (result, { id }) => {
      const key = detailKey(id);
      const current = queryClient.getQueryData<ApiResult<T>>(key);

      queryClient.setQueryData<ApiResult<T>>(key, { data: result, meta: current?.meta ?? null });
    },
    onSettled: async () => {
      await Promise.all(alsoRefresh.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
};

export const useSetPlaylistEditor = (): UndoableMutationResult<Playlist, SetEditorInput, SetEditorContext<Playlist>> =>
  useSetEditor<Playlist>({ path: 'playlists', detailKey: QUERY_KEYS.playlists.detail, alsoRefresh: [QUERY_KEYS.playlists.list] });

export const useSetGroupEditor = (): UndoableMutationResult<Group, SetEditorInput, SetEditorContext<Group>> =>
  useSetEditor<Group>({ path: 'groups', detailKey: QUERY_KEYS.groups.detail, alsoRefresh: [QUERY_KEYS.groups.list] });
