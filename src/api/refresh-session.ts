import { AxiosError } from 'axios';

export type TokenPair = { token: string; refreshToken: string };

/**
 * What came of trying to refresh. `ended` means the server said the sign-in is over (signed out
 * elsewhere, or 30 days passed), so the app signs out. `unavailable` means the refresh could not be
 * made right now (offline, the server is down); the session stays and the next request tries again.
 */
export type RefreshOutcome = { kind: 'refreshed'; tokens: TokenPair } | { kind: 'ended' } | { kind: 'unavailable' };

export type RefreshDeps = {
  /** The refresh token this tab is using now. */
  currentRefreshToken: () => string | null;
  /** The pair on the device, which another tab may have rotated already. Null when signed out. */
  readStored: () => Promise<{ token: string; refreshToken: string } | null>;
  writeStored: (tokens: TokenPair) => Promise<void>;
  /** Swaps the refresh token for a new pair on the server. */
  exchange: (refreshToken: string) => Promise<TokenPair>;
  /** Runs one refresh at a time across every tab of the app. */
  withLock: <T>(task: () => Promise<T>) => Promise<T>;
};

const SESSION_OVER_STATUSES = new Set([400, 401, 403]);

/**
 * Refreshes the session without racing other tabs. Each tab waits its turn, then checks whether a tab
 * before it already rotated the token; if so it takes that pair instead of spending the old token
 * again, which the server would read as a copied token.
 */
export const refreshSession = async (deps: RefreshDeps): Promise<RefreshOutcome> => {
  const current = deps.currentRefreshToken();

  if (!current) {
    return { kind: 'ended' };
  }

  return deps.withLock(async () => {
    const stored = await deps.readStored();

    if (stored && stored.refreshToken !== current) {
      return { kind: 'refreshed', tokens: { token: stored.token, refreshToken: stored.refreshToken } };
    }

    try {
      const tokens = await deps.exchange(current);

      // Saved before the lock opens, so the next tab sees the new pair.
      await deps.writeStored(tokens);

      return { kind: 'refreshed', tokens };
    } catch (error) {
      const status = error instanceof AxiosError ? error.response?.status : undefined;

      return status !== undefined && SESSION_OVER_STATUSES.has(status) ? { kind: 'ended' } : { kind: 'unavailable' };
    }
  });
};

type LockManager = { request: <T>(name: string, task: () => Promise<T>) => Promise<T> };

/** One refresh at a time across tabs where the browser offers Web Locks; elsewhere just runs it. */
export const withRefreshLock = <T>(task: () => Promise<T>): Promise<T> => {
  const locks = (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks;

  return locks ? locks.request('my-fav-to-watch:refresh', task) : task();
};
