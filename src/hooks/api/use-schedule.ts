import { type QueryKey, type UseMutationResult, type UseQueryResult, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { QUERY_KEYS } from '@/api/query-keys';
import { useAuth } from '@/context/auth-context';
import { dropLabel } from '@/features/schedule/drag';
import { deviceTimeZone } from '@/features/schedule/time-zone';
import type {
  ApiError,
  ScheduleSettings,
  SeriesPlan,
  ShowEpisode,
  ShowSeason,
  WatchEvent,
  WatchEventStatus,
  WeeklySlot,
} from '@/types';
import { type ApiResult, useApiRequest } from '../use-api-request';
import { useApiMutation } from '../use-api-mutation';

/** A schedule write can move series episodes, mark the library and send an ask, so all three refresh. */
const SCHEDULE_WRITES = [QUERY_KEYS.schedule.all, QUERY_KEYS.library.all, QUERY_KEYS.notifications];

/** How often an open app checks for watches that just ended. */
const ASK_EVERY_MS = 5 * 60_000;

export const useScheduleSettings = (): UseQueryResult<ApiResult<ScheduleSettings>, ApiError> =>
  useApiRequest<ScheduleSettings>({
    key: QUERY_KEYS.schedule.settings,
    url: '/schedule/settings',
    params: { timeZone: deviceTimeZone() },
  });

export type SaveSettingsInput = { slots: WeeklySlot[]; episodesPerDay: number };

/** Saves watch times in the device's time zone. Series refill around them. */
export const useSaveScheduleSettings = (): UseMutationResult<ScheduleSettings, ApiError, SaveSettingsInput> =>
  useApiMutation<SaveSettingsInput, ScheduleSettings>({
    method: 'put',
    url: '/schedule/settings',
    body: (input) => ({ ...input, timeZone: deviceTimeZone() }),
    invalidates: SCHEDULE_WRITES,
  });

/** Events between two instants. The previous answer stays up while the next period loads. */
export const useWatchEvents = (from: Date, to: Date): UseQueryResult<ApiResult<WatchEvent[]>, ApiError> => {
  const [start, end] = [from.toISOString(), to.toISOString()];

  return useApiRequest<WatchEvent[]>({
    key: QUERY_KEYS.schedule.events(start, end),
    url: '/schedule/events',
    params: { from: start, to: end },
    keepPrevious: true,
  });
};

export const useWatchEvent = (id: string): UseQueryResult<ApiResult<WatchEvent>, ApiError> =>
  useApiRequest<WatchEvent>({ key: QUERY_KEYS.schedule.event(id), url: `/schedule/events/${id}`, enabled: id.length > 0 });

/**
 * Watches that ended without an answer. Asking also makes the server send any asks that are due, so
 * the app polls it while open and signed in.
 */
export const useSchedulePrompts = (poll = false): UseQueryResult<ApiResult<WatchEvent[]>, ApiError> => {
  const { user } = useAuth();

  return useApiRequest<WatchEvent[]>({
    key: QUERY_KEYS.schedule.prompts,
    url: '/schedule/prompts',
    enabled: Boolean(user),
    ...(poll ? { refetchInterval: ASK_EVERY_MS } : {}),
  });
};

export const useSeriesPlans = (): UseQueryResult<ApiResult<SeriesPlan[]>, ApiError> =>
  useApiRequest<SeriesPlan[]>({ key: QUERY_KEYS.schedule.series, url: '/schedule/series' });

export const useShowSeasons = (itemId: string, enabled = true): UseQueryResult<ApiResult<ShowSeason[]>, ApiError> =>
  useApiRequest<ShowSeason[]>({
    key: QUERY_KEYS.schedule.seasons(itemId),
    url: `/schedule/shows/${encodeURIComponent(itemId)}/seasons`,
    enabled: enabled && itemId.length > 0,
  });

export const useSeasonEpisodes = (itemId: string, season: number | null): UseQueryResult<ApiResult<ShowEpisode[]>, ApiError> =>
  useApiRequest<ShowEpisode[]>({
    key: QUERY_KEYS.schedule.episodes(itemId, season ?? 0),
    url: `/schedule/shows/${encodeURIComponent(itemId)}/seasons/${season ?? 0}`,
    enabled: itemId.length > 0 && season !== null,
  });

export type ScheduleWatchInput = {
  itemId: string;
  startsAt: string;
  endsAt?: string;
  season?: number;
  episode?: number;
};

/** Puts a film, or one episode, on the calendar at a picked time. Undo takes it off again. */
export const useScheduleWatch = (): UseMutationResult<WatchEvent, ApiError, ScheduleWatchInput> =>
  useApiMutation<ScheduleWatchInput, WatchEvent>({
    method: 'post',
    url: '/schedule/events',
    body: (input) => ({ ...input, timeZone: deviceTimeZone() }),
    invalidates: SCHEDULE_WRITES,
  });

export type MoveWatchInput = { id: string; startsAt: string; endsAt?: string };

/** Moves an event to a picked time, which keeps it there when series refill. */
export const useMoveWatch = (): UseMutationResult<WatchEvent, ApiError, MoveWatchInput> =>
  useApiMutation<MoveWatchInput, WatchEvent>({
    method: 'patch',
    url: ({ id }) => `/schedule/events/${id}`,
    body: ({ startsAt, endsAt }) => ({ startsAt, ...(endsAt ? { endsAt } : {}) }),
    invalidates: SCHEDULE_WRITES,
  });

export type DragWatchInput = { event: WatchEvent; startsAt: Date; endsAt: Date };

type DragContext = { lists: [QueryKey, ApiResult<WatchEvent[]> | undefined][] };

/**
 * Moves a watch dragged on the calendar. It shows in its new place at once and is pinned there, so
 * series refill around it. Undo puts it back as it was: a series' own episode goes back to the series.
 */
export const useDragWatch = (): UseMutationResult<WatchEvent, ApiError, DragWatchInput> => {
  const queryClient = useQueryClient();
  const listsKey = [...QUERY_KEYS.schedule.all, 'events'];

  return useApiMutation<DragWatchInput, WatchEvent, DragContext>({
    method: 'patch',
    url: ({ event }) => `/schedule/events/${event.id}`,
    body: ({ startsAt, endsAt }) => ({ startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }),
    invalidates: SCHEDULE_WRITES,
    undo: ({ event, startsAt }) => ({ done: `Moved to ${dropLabel(startsAt)}`, failed: 'Couldn’t move that', body: event.item.title }),
    onMutate: async ({ event, startsAt, endsAt }) => {
      await queryClient.cancelQueries({ queryKey: listsKey });

      const lists = queryClient.getQueriesData<ApiResult<WatchEvent[]>>({ queryKey: listsKey });
      const moved: WatchEvent = { ...event, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), pinned: true };

      lists.forEach(([key, list]) => {
        if (list) {
          queryClient.setQueryData<ApiResult<WatchEvent[]>>(key, {
            ...list,
            data: list.data.map((row) => (row.id === event.id ? moved : row)),
          });
        }
      });

      return { lists };
    },
    onRollback: (_input, context) => {
      context?.lists.forEach(([key, list]) => queryClient.setQueryData(key, list));
    },
    revert: async ({ event }) => {
      await api.patch(`/schedule/events/${event.id}`, {
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        ...(event.pinned ? {} : { pinned: false }),
      });
    },
  });
};

export type AnswerWatchInput = { event: WatchEvent; status: WatchEventStatus };

const ANSWER_DONE: Record<WatchEventStatus, string> = {
  watched: 'Marked watched',
  missed: 'Marked missed',
  planned: 'Answer taken back',
};

/** Says whether a watch happened. Undo takes the answer back. */
export const useAnswerWatch = (): UseMutationResult<WatchEvent, ApiError, AnswerWatchInput> =>
  useApiMutation<AnswerWatchInput, WatchEvent>({
    method: 'patch',
    url: ({ event }) => `/schedule/events/${event.id}`,
    body: ({ status }) => ({ status }),
    invalidates: SCHEDULE_WRITES,
    undo: ({ event, status }) => ({ done: ANSWER_DONE[status], failed: 'Couldn’t save that', body: event.item.title }),
    revert: async ({ event }) => {
      await api.patch(`/schedule/events/${event.id}`, { status: event.status });
    },
  });

/** Moves a watch to the next free watch time it fits in, or to a picked time. */
export const useRescheduleWatch = (): UseMutationResult<WatchEvent, ApiError, { id: string; startsAt?: string }> =>
  useApiMutation<{ id: string; startsAt?: string }, WatchEvent>({
    method: 'post',
    url: ({ id }) => `/schedule/events/${id}/reschedule`,
    body: ({ startsAt }) => (startsAt ? { startsAt } : {}),
    invalidates: SCHEDULE_WRITES,
  });

/** Takes a watch off the calendar. Undo puts it back. */
export const useRemoveWatch = (): UseMutationResult<{ id: string }, ApiError, WatchEvent> =>
  useApiMutation<WatchEvent, { id: string }>({
    method: 'delete',
    url: (event) => `/schedule/events/${event.id}`,
    invalidates: SCHEDULE_WRITES,
    undo: (event) => ({ done: 'Taken off your schedule', failed: 'Couldn’t take that off', body: event.item.title }),
    revert: async (event) => {
      await api.post(`/schedule/events/${event.id}/restore`, {});
    },
  });

export type StartSeriesInput = { itemId: string; season?: number; episode?: number; episodesPerDay?: number };

/** Starts filling watch times with a show's episodes. */
export const useStartSeries = (): UseMutationResult<SeriesPlan, ApiError, StartSeriesInput> =>
  useApiMutation<StartSeriesInput, SeriesPlan>({
    method: 'post',
    url: '/schedule/series',
    body: (input) => ({ ...input, timeZone: deviceTimeZone() }),
    invalidates: SCHEDULE_WRITES,
  });

export type UpdateSeriesInput = {
  id: string;
  episodesPerDay?: number;
  status?: 'active' | 'paused';
  season?: number;
  episode?: number;
};

export const useUpdateSeries = (): UseMutationResult<SeriesPlan, ApiError, UpdateSeriesInput> =>
  useApiMutation<UpdateSeriesInput, SeriesPlan>({
    method: 'patch',
    url: ({ id }) => `/schedule/series/${id}`,
    body: ({ id: _id, ...changes }) => changes,
    invalidates: SCHEDULE_WRITES,
  });

/** Stops a series: its filled-in episodes come off; past ones and ones placed by hand stay. */
export const useStopSeries = (): UseMutationResult<{ id: string }, ApiError, SeriesPlan> =>
  useApiMutation<SeriesPlan, { id: string }>({
    method: 'delete',
    url: (plan) => `/schedule/series/${plan.id}`,
    invalidates: SCHEDULE_WRITES,
  });
