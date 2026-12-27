import { type QueryClient, type UseMutationResult, type UseQueryResult, useQueryClient } from '@tanstack/react-query';
import { api, toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/api/query-keys';
import type { ApiError, Group, Visibility } from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';
import type { UndoableMutationResult } from '../use-undoable-mutation';

export const useGroups = (): UseQueryResult<ApiResult<Group[]>, ApiError> =>
  useApiRequest<Group[]>({ key: QUERY_KEYS.groups.list, url: '/groups' });

export const useGroup = (id: string): UseQueryResult<ApiResult<Group>, ApiError> =>
  useApiRequest<Group>({ key: QUERY_KEYS.groups.detail(id), url: `/groups/${id}`, enabled: id.length > 0 });

export type NewGroupInput = {
  name: string;
  description: string;
  visibility: Visibility;
};

export const useCreateGroup = (): UseMutationResult<Group, ApiError, NewGroupInput> =>
  useApiMutation<NewGroupInput, Group>({
    method: 'post',
    url: '/groups',
    invalidates: [QUERY_KEYS.groups.all],
  });

export type GroupUpdate = Partial<NewGroupInput> & { id: string };

type GroupCacheContext = { detail: ApiResult<Group> | undefined; list: ApiResult<Group[]> | undefined };

/** A group's name from whatever is cached, for the Undo pop-up. */
const groupName = (queryClient: QueryClient, id: string): string | undefined =>
  queryClient.getQueryData<ApiResult<Group>>(QUERY_KEYS.groups.detail(id))?.data.name ??
  queryClient.getQueryData<ApiResult<Group[]>>(QUERY_KEYS.groups.list)?.data.find((group) => group.id === id)?.name;

/** Changes a group in its own cache and in the groups list, or with null takes it off the list, and keeps what was there. */
const changeGroup = async (queryClient: QueryClient, id: string, change: (group: Group) => Group | null, { detail: withDetail = true } = {}): Promise<GroupCacheContext> => {
  const detailKey = QUERY_KEYS.groups.detail(id);
  const listKey = QUERY_KEYS.groups.list;

  await Promise.all([queryClient.cancelQueries({ queryKey: detailKey }), queryClient.cancelQueries({ queryKey: listKey })]);

  const detail = queryClient.getQueryData<ApiResult<Group>>(detailKey);
  const list = queryClient.getQueryData<ApiResult<Group[]>>(listKey);
  const next = detail && withDetail ? change(detail.data) : null;

  if (detail && next) {
    queryClient.setQueryData<ApiResult<Group>>(detailKey, { ...detail, data: next });
  }

  if (list) {
    queryClient.setQueryData<ApiResult<Group[]>>(listKey, {
      ...list,
      data: list.data.flatMap((group) => {
        if (group.id !== id) {
          return [group];
        }

        const changed = change(group);

        return changed ? [changed] : [];
      }),
    });
  }

  return { detail, list };
};

/** Sends one change for Undo, so a refusal reaches the pop-up in the API's own words. */
const send = async (request: () => Promise<unknown>): Promise<void> => {
  try {
    await request();
  } catch (error) {
    throw toApiError(error);
  }
};

/** The group as it was before a change, from what onMutate kept. */
const groupBefore = (id: string, context: GroupCacheContext | undefined): Group | undefined =>
  context?.detail?.data ?? context?.list?.data.find((group) => group.id === id);

const restoreGroup = (queryClient: QueryClient, id: string, context: GroupCacheContext | undefined): void => {
  if (context?.detail) {
    queryClient.setQueryData(QUERY_KEYS.groups.detail(id), context.detail);
  }

  if (context?.list) {
    queryClient.setQueryData(QUERY_KEYS.groups.list, context.list);
  }
};

/** Renames a group or changes who can see it. It shows at once, and goes back on Undo or a refusal. */
export const useUpdateGroup = (): UndoableMutationResult<Group, GroupUpdate, GroupCacheContext> => {
  const queryClient = useQueryClient();

  return useApiMutation<GroupUpdate, Group, GroupCacheContext>({
    method: 'patch',
    url: ({ id }) => `/groups/${id}`,
    body: ({ id: _id, ...rest }) => rest,
    invalidates: [QUERY_KEYS.groups.all, QUERY_KEYS.playlists.all],
    undo: ({ id, name }) => ({ done: 'Group saved', failed: 'Couldn’t save the group', body: name ?? groupName(queryClient, id) }),
    // Saves the fields that changed back to what they were.
    revert: async ({ id, ...changes }, _saved, context) => {
      const before = groupBefore(id, context);

      if (before) {
        const previous = Object.fromEntries(Object.keys(changes).map((key) => [key, before[key as keyof typeof changes]]));

        await send(() => api.patch(`/groups/${id}`, previous));
      }
    },
    onMutate: ({ id, ...changes }) => changeGroup(queryClient, id, (group) => ({ ...group, ...changes })),
    onRollback: ({ id }, context) => restoreGroup(queryClient, id, context),
  });
};

/** `isOwner` deletes the group for everyone; anyone else only leaves it. */
export type LeaveGroupInput = { id: string; isOwner: boolean };

/** Deletes or leaves a group. It leaves the list at once, and comes back on Undo or a refusal. */
export const useLeaveGroup = (): UndoableMutationResult<{ id: string }, LeaveGroupInput, GroupCacheContext> => {
  const queryClient = useQueryClient();

  return useApiMutation<LeaveGroupInput, { id: string }, GroupCacheContext>({
    method: 'delete',
    url: ({ id }) => `/groups/${id}`,
    invalidates: [QUERY_KEYS.groups.all, QUERY_KEYS.playlists.all],
    undo: ({ id, isOwner }) => ({
      done: isOwner ? 'Group deleted' : 'You left the group',
      failed: isOwner ? 'Couldn’t delete the group' : 'Couldn’t leave the group',
      body: groupName(queryClient, id),
    }),
    // The owner brings the group back with the playlists it held; anyone else joins again with its code.
    revert: async ({ id, isOwner }, _saved, context) => {
      const before = groupBefore(id, context);

      if (isOwner) {
        await send(() => api.post(`/groups/${id}/restore`, { playlistIds: before?.playlists.map((playlist) => playlist.id) ?? [] }));

        return;
      }

      if (before?.inviteCode) {
        await send(() => api.post('/invites/accept', { code: before.inviteCode }));
      }
    },
    // Only the list changes: the group's own page is closing, and keeps its copy in case of Undo.
    onMutate: ({ id }) => changeGroup(queryClient, id, () => null, { detail: false }),
    onRollback: ({ id }, context) => restoreGroup(queryClient, id, context),
  });
};
