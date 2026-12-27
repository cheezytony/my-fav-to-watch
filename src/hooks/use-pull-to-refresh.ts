import { type QueryClient, type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useSheets } from '@/context/sheet-context';

export type PullToRefresh = {
  /** False when there is nothing to refresh. */
  enabled: boolean;
  /** True on phones, where ScrollView's RefreshControl draws the pull; the web uses useWebPullGesture instead. */
  native: boolean;
  /** True only while a pull the person made is loading, never for a refetch the app started by itself. */
  refreshing: boolean;
  onRefresh: () => void;
};

const FALLBACK_MESSAGE = 'Check your connection and try again.';

/** RefreshControl only does anything on phones; on the web, ScrollView ignores it. */
export const usesNativeRefreshControl = (os: typeof Platform.OS = Platform.OS): boolean => os !== 'web';

/**
 * Refetches every query on screen under each key, stale or not, and fails if any of them does.
 * The data already shown stays while the new answers load, so a screen never drops back to its skeleton.
 */
export const refreshQueries = async (client: QueryClient, keys: readonly QueryKey[]): Promise<void> => {
  await Promise.all(keys.map((queryKey) => client.refetchQueries({ queryKey, type: 'active' }, { throwOnError: true })));
};

const messageOf = (error: unknown): string => {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string' && error.message.length > 0) {
    return error.message;
  }

  return FALLBACK_MESSAGE;
};

/**
 * Pull to refresh for a screen: pulling reloads the queries under `keys` and shows the spinner until they're back.
 * A second pull while one is loading does nothing, and a failed refresh keeps what's on screen and says so in a notice.
 */
export const usePullToRefresh = (keys: readonly QueryKey[]): PullToRefresh => {
  const queryClient = useQueryClient();
  const { notify } = useSheets();
  const [refreshing, setRefreshing] = useState(false);
  const latestKeys = useRef(keys);
  const running = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    latestKeys.current = keys;
  });

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const onRefresh = useCallback((): void => {
    if (running.current) {
      return;
    }

    running.current = true;
    setRefreshing(true);

    refreshQueries(queryClient, latestKeys.current)
      .catch((error: unknown) => {
        if (mounted.current) {
          notify({ title: 'Couldn’t refresh', body: messageOf(error), tone: 'error' });
        }
      })
      .finally(() => {
        running.current = false;

        if (mounted.current) {
          setRefreshing(false);
        }
      });
  }, [notify, queryClient]);

  return { enabled: keys.length > 0, native: usesNativeRefreshControl(), refreshing, onRefresh };
};
