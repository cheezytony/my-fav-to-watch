import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { useSheets } from '@/context/sheet-context';
import { refreshQueries, usePullToRefresh, usesNativeRefreshControl } from '@/hooks/use-pull-to-refresh';

jest.mock('@/context/sheet-context', () => ({ useSheets: jest.fn() }));

type Deferred = { promise: Promise<string[]>; resolve: (value: string[]) => void; reject: (error: unknown) => void };

const deferred = (): Deferred => {
  let resolve: Deferred['resolve'] = () => undefined;
  let reject: Deferred['reject'] = () => undefined;
  const promise = new Promise<string[]>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });

  return { promise, resolve, reject };
};

const LIBRARY = ['library'] as const;

describe('usePullToRefresh', () => {
  const notify = jest.fn();
  let client: QueryClient;
  let answers: Deferred[];
  const fetchLibrary = jest.fn(async (): Promise<string[]> => {
    const answer = deferred();

    answers.push(answer);

    return answer.promise;
  });

  const wrapper = ({ children }: { children: ReactNode }): ReactElement => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

  const renderScreen = async (keys: readonly (readonly string[])[] = [LIBRARY]) =>
    renderHook(
      () => ({
        library: useQuery({ queryKey: ['library', 'list'], queryFn: fetchLibrary }),
        pull: usePullToRefresh(keys),
      }),
      { wrapper },
    );

  beforeEach(() => {
    notify.mockReset();
    fetchLibrary.mockClear();
    answers = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    jest.mocked(useSheets).mockReturnValue({ notify } as unknown as ReturnType<typeof useSheets>);
  });

  afterEach(() => {
    client.clear();
  });

  it('reloads the screen’s queries, keeps what was shown while they load, and stops spinning when they’re back', async () => {
    const { result } = await renderScreen();

    await act(async () => answers[0]?.resolve(['Arrival']));
    await waitFor(() => expect(result.current.library.data).toEqual(['Arrival']));
    expect(result.current.pull.refreshing).toBe(false);

    await act(async () => result.current.pull.onRefresh());

    expect(fetchLibrary).toHaveBeenCalledTimes(2);
    expect(result.current.pull.refreshing).toBe(true);
    expect(result.current.library.isLoading).toBe(false);
    expect(result.current.library.data).toEqual(['Arrival']);

    await act(async () => answers[1]?.resolve(['Arrival', 'Made In Lagos']));

    await waitFor(() => expect(result.current.pull.refreshing).toBe(false));
    expect(result.current.library.data).toEqual(['Arrival', 'Made In Lagos']);
    expect(notify).not.toHaveBeenCalled();
  });

  it('ignores a second pull while the first is still loading', async () => {
    const { result } = await renderScreen();

    await act(async () => answers[0]?.resolve(['Arrival']));
    await waitFor(() => expect(result.current.library.isSuccess).toBe(true));

    await act(async () => result.current.pull.onRefresh());
    await act(async () => result.current.pull.onRefresh());

    expect(fetchLibrary).toHaveBeenCalledTimes(2);

    await act(async () => answers[1]?.resolve(['Arrival']));
    await waitFor(() => expect(result.current.pull.refreshing).toBe(false));
  });

  it('keeps the old data when a refresh fails and says why in a notice', async () => {
    const { result } = await renderScreen();

    await act(async () => answers[0]?.resolve(['Arrival']));
    await waitFor(() => expect(result.current.library.isSuccess).toBe(true));

    await act(async () => result.current.pull.onRefresh());
    await act(async () => answers[1]?.reject({ code: 'NETWORK', message: 'You’re offline.' }));

    await waitFor(() => expect(result.current.pull.refreshing).toBe(false));
    expect(result.current.library.data).toEqual(['Arrival']);
    expect(notify).toHaveBeenCalledWith({ title: 'Couldn’t refresh', body: 'You’re offline.', tone: 'error' });
  });

  it('falls back to a plain message when the error has none', async () => {
    const { result } = await renderScreen();

    await act(async () => answers[0]?.resolve(['Arrival']));
    await waitFor(() => expect(result.current.library.isSuccess).toBe(true));

    await act(async () => result.current.pull.onRefresh());
    await act(async () => answers[1]?.reject(new Error('')));

    await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.objectContaining({ body: 'Check your connection and try again.' })));
  });

  it('is off for a screen with nothing to refresh, and on for one with keys', async () => {
    const empty = await renderScreen([]);
    const keyed = await renderScreen();

    expect(empty.result.current.pull.enabled).toBe(false);
    expect(keyed.result.current.pull.enabled).toBe(true);
  });
});

describe('usesNativeRefreshControl', () => {
  it('uses RefreshControl on phones and the web gesture on the web, where ScrollView ignores RefreshControl', () => {
    expect(usesNativeRefreshControl('ios')).toBe(true);
    expect(usesNativeRefreshControl('android')).toBe(true);
    expect(usesNativeRefreshControl('web')).toBe(false);
  });
});

describe('refreshQueries', () => {
  it('refetches only the queries on screen under the keys, even ones that are still fresh', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    const onScreen = jest.fn(async () => 'fresh');
    const elsewhere = jest.fn(async () => 'other');
    const offScreen = jest.fn(async () => 'cached');

    await client.prefetchQuery({ queryKey: ['library', 'entry', 'e1'], queryFn: offScreen });

    const { unmount } = await renderHook(
      () => {
        useQuery({ queryKey: ['library', 'list'], queryFn: onScreen });
        useQuery({ queryKey: ['playlists', 'list'], queryFn: elsewhere });
      },
      { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> },
    );

    await waitFor(() => expect(onScreen).toHaveBeenCalledTimes(1));

    await act(async () => refreshQueries(client, [['library']]));

    expect(onScreen).toHaveBeenCalledTimes(2);
    expect(elsewhere).toHaveBeenCalledTimes(1);
    expect(offScreen).toHaveBeenCalledTimes(1);

    await unmount();
    client.clear();
  });
});
