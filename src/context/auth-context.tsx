import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactElement, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/api/client';
import { queryPersister } from '@/api/query-client';
import { parseStoredSession, readStoredSession, SESSION_KEY, type StoredSession, writeStoredSession } from '@/api/session-storage';
import { getTokens, setSessionExpiredHandler, setTokens, setTokensRefreshedHandler } from '@/api/token-store';
import type { ApiEnvelope, User } from '@/types';
import { settleHeldWrites } from '@/features/undo/held-writes';

export type AuthStatus = 'loading' | 'guest' | 'signed-in';

export type SessionPayload = StoredSession;

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  startSession: (payload: SessionPayload) => Promise<void>;
  setUser: (user: User) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** The web app's other tabs share one session: a sign-out or a refresh in one reaches the rest. */
const subscribeToOtherTabs = (onChange: (session: SessionPayload | null) => void): (() => void) => {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => undefined;
  }

  const listener = (event: StorageEvent): void => {
    if (event.key === SESSION_KEY || event.key === null) {
      onChange(parseStoredSession(event.newValue));
    }
  };

  window.addEventListener('storage', listener);

  return () => window.removeEventListener('storage', listener);
};

export const AuthProvider = ({ children }: { children: ReactNode }): ReactElement => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<SessionPayload | null>(null);
  const userIdRef = useRef<string | null>(null);

  userIdRef.current = session?.user.id ?? null;

  useEffect(() => {
    let active = true;

    void readStoredSession().then((stored) => {
      if (!active) {
        return;
      }

      if (stored) {
        setTokens({ token: stored.token, refreshToken: stored.refreshToken });
        setSession(stored);
      }

      setStatus(stored ? 'signed-in' : 'guest');

      if (stored) {
        // The stored profile shows at once; the server's copy replaces it when it arrives.
        void api
          .get<ApiEnvelope<User>>('/me')
          .then(({ data }) => {
            if (active && data.data) {
              setSession((current) => {
                const next = current ? { ...current, user: data.data as User } : current;

                if (next) {
                  void writeStoredSession(next);
                }

                return next;
              });
            }
          })
          .catch(() => undefined);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const endSession = useCallback(async (): Promise<void> => {
    setTokens({ token: null, refreshToken: null });
    setSession(null);
    setStatus('guest');
    queryClient.clear();

    await Promise.all([writeStoredSession(null), queryPersister.removeClient()]);
  }, [queryClient]);

  const signOut = useCallback(async (): Promise<void> => {
    // Changes still in their Undo time go now, while the sign-in that made them still works.
    await settleHeldWrites();

    const { refreshToken } = getTokens();

    if (refreshToken) {
      // Best effort: the server forgets this device's refresh token. Signing out goes ahead either way.
      await api.post('/auth/logout', { refreshToken }).catch(() => undefined);
    }

    await endSession();
  }, [endSession]);

  useEffect(() => {
    setSessionExpiredHandler(() => void endSession());
    setTokensRefreshedHandler((tokens) => {
      setSession((current) => {
        if (!current || !tokens.token || !tokens.refreshToken) {
          return current;
        }

        // The HTTP layer already saved the rotated pair to the device.
        return { ...current, token: tokens.token, refreshToken: tokens.refreshToken };
      });
    });

    const unsubscribe = subscribeToOtherTabs((stored) => {
      if (!stored) {
        if (getTokens().refreshToken) {
          // Signed out in another tab. Clear this one too; the server already ended the sign-in.
          void endSession();
        }

        return;
      }

      if (userIdRef.current && userIdRef.current !== stored.user.id) {
        // Another profile signed in elsewhere: none of this one's data may show.
        queryClient.clear();
      }

      setTokens({ token: stored.token, refreshToken: stored.refreshToken });
      setSession(stored);
      setStatus('signed-in');
    });

    return () => {
      setSessionExpiredHandler(null);
      setTokensRefreshedHandler(null);
      unsubscribe();
    };
  }, [endSession, queryClient]);

  const startSession = useCallback(async (payload: SessionPayload): Promise<void> => {
    setTokens({ token: payload.token, refreshToken: payload.refreshToken });
    setSession(payload);
    setStatus('signed-in');

    await writeStoredSession(payload);
  }, []);

  const setUser = useCallback((user: User): void => {
    setSession((current) => {
      if (!current) {
        return current;
      }

      const next = { ...current, user };

      void writeStoredSession(next);

      return next;
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user: session?.user ?? null, startSession, setUser, signOut }),
    [status, session, startSession, setUser, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }

  return context;
};

/** For screens behind the onboarding gate, where a user always exists. */
export const useCurrentUser = (): User => {
  const { user } = useAuth();

  if (!user) {
    throw new Error('useCurrentUser needs a signed-in user.');
  }

  return user;
};
