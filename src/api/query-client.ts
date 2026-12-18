import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { type Query, QueryClient } from '@tanstack/react-query';

/** How long a copy kept on the device stays usable before it is thrown away. */
export const CACHE_MAX_AGE = 7 * 24 * 60 * 60_000;

/** Bump this when a cached response's shape changes, so old copies are dropped. */
export const CACHE_BUSTER = 'v1';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Kept in memory as long as on disk, or the device copy would lose entries.
      gcTime: CACHE_MAX_AGE,
      retry: 1,
      // Refetch when the app comes back to the foreground (see app-focus.ts).
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 0,
    },
  },
});

/** The device copy of the query cache: localStorage on the web, AsyncStorage on phones. */
export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'my-fav-to-watch:cache',
  throttleTime: 1_000,
});

/** Catalog searches change all the time and are cheap to repeat, so only the user's own data is kept. */
export const shouldKeepOnDevice = (query: Query): boolean =>
  query.state.status === 'success' && query.queryKey[0] !== 'catalog';
