import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { api } from '@/api/client';
import { QUERY_KEYS } from '@/api/query-keys';
import { watch } from '@/components/schedule/__fixtures__/watch';
import { getUndoNotes, pressUndo, resetUndoNotes } from '@/features/undo/undo-notes';
import { useDragWatch } from '@/hooks/api/use-schedule';
import type { WatchEvent } from '@/types';

jest.mock('@/api/client', () => ({
  api: { request: jest.fn(), patch: jest.fn() },
  toApiError: (error: unknown) => error,
}));

jest.mock('@/context/auth-context', () => ({ useAuth: () => ({ user: null }) }));

const key = QUERY_KEYS.schedule.events('from', 'to');

const setup = async (event: WatchEvent) => {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: 0, gcTime: Infinity }, queries: { retry: 0 } } });
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

  client.setQueryData(key, { data: [event], meta: null });

  const hook = await renderHook(() => useDragWatch(), { wrapper });

  return { ...hook, client };
};

const shown = (client: QueryClient): WatchEvent | undefined => client.getQueryData<{ data: WatchEvent[] }>(key)?.data[0];

describe('useDragWatch', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetUndoNotes();
    jest.mocked(api.request).mockReset().mockResolvedValue({ data: { data: watch({ pinned: true }) } });
    jest.mocked(api.patch).mockReset().mockResolvedValue({ data: { data: watch() } });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the watch in its new place at once, pins it, and offers Undo', async () => {
    const event = watch();
    const startsAt = new Date(2026, 11, 31, 21);
    const endsAt = new Date(2026, 11, 31, 21, 50);
    const { result, client } = await setup(event);

    await act(async () => {
      result.current.mutate({ event, startsAt, endsAt });
      await jest.advanceTimersByTimeAsync(0);
    });

    expect(api.request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'patch', url: '/schedule/events/w1', data: { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() } }),
    );
    expect(getUndoNotes()).toEqual([expect.objectContaining({ label: expect.objectContaining({ done: expect.stringMatching(/^Moved to Thu 9:00\sPM$/), body: 'Severance' }) })]);
    expect(shown(client)).toEqual(expect.objectContaining({ startsAt: startsAt.toISOString(), pinned: true }));
  });

  it('on Undo puts it back where it was and hands a series episode back to the series', async () => {
    const event = watch();
    const { result, client } = await setup(event);

    await act(async () => {
      result.current.mutate({ event, startsAt: new Date(2026, 11, 31, 21), endsAt: new Date(2026, 11, 31, 21, 50) });
      await jest.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      await pressUndo(getUndoNotes()[0].id);
    });

    expect(shown(client)?.startsAt).toBe(event.startsAt);
    expect(api.patch).toHaveBeenCalledWith('/schedule/events/w1', { startsAt: event.startsAt, endsAt: event.endsAt, pinned: false });
  });

  it('leaves a pinned watch pinned on Undo', async () => {
    const event = watch({ pinned: true, planId: null });
    const { result } = await setup(event);

    await act(async () => {
      result.current.mutate({ event, startsAt: new Date(2026, 11, 31, 21), endsAt: new Date(2026, 11, 31, 21, 50) });
      await jest.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      await pressUndo(getUndoNotes()[0].id);
    });

    expect(api.patch).toHaveBeenCalledWith('/schedule/events/w1', { startsAt: event.startsAt, endsAt: event.endsAt });
  });
});
