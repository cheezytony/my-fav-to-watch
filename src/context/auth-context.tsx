import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactElement, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '@/api/client';
import { queryPersister } from '@/api/query-client';
import { getTokens, setSessionExpiredHandler, setTokens, setTokensRefreshedHandler } from '@/api/token-store';
import type { ApiEnvelope, User } from '@/types';

export type AuthStatus = 'loading' | 'guest' | 'signed-in';

export type SessionPayload = {
  token: string;
  refreshToken: string;
  user: User;
};

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  startSession: (payload: SessionPayload) => Promise<void>;
  setUser: (user: User) => void;
  signOut: () => Promise<void>;
};

const SESSION_KEY = 'my-fav-to-watch:session';

const AuthContext = createContext<AuthContextValue | null>(null);

const readSession = async (): Promise<SessionPayload | null> => {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);

    return raw ? (JSON.parse(raw) as SessionPayload) : null;
  } catch {
    return null;
  }
};

const writeSession = async (payload: SessionPayload | null): Promise<void> => {
  try {
    if (payload) {
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    } else {
      await AsyncStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Storage can be blocked (a sandboxed web preview). The session still lives for this visit.
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }): ReactElement => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<SessionPayload | null>(null);

  useEffect(() => {
    let active = true;

    void readSession().then((stored) => {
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
                  void writeSession(next);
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

    await Promise.all([writeSession(null), queryPersister.removeClient()]);
  }, [queryClient]);

  const signOut = useCallback(async (): Promise<void> => {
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

        const next = { ...current, token: tokens.token, refreshToken: tokens.refreshToken };

        void writeSession(next);

        return next;
      });
    });

    return () => {
      setSessionExpiredHandler(null);
      setTokensRefreshedHandler(null);
    };
  }, [endSession]);

  const startSession = useCallback(async (payload: SessionPayload): Promise<void> => {
    setTokens({ token: payload.token, refreshToken: payload.refreshToken });
    setSession(payload);
    setStatus('signed-in');

    await writeSession(payload);
  }, []);

  const setUser = useCallback((user: User): void => {
    setSession((current) => {
      if (!current) {
        return current;
      }

      const next = { ...current, user };

      void writeSession(next);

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
