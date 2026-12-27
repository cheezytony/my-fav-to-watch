import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { isClosing } from '@/features/undo/held-writes';
import type { ApiEnvelope, ApiError } from '@/types';
import { refreshSession, type TokenPair, withRefreshLock } from './refresh-session';
import { readStoredSession, writeStoredTokens } from './session-storage';
import { getTokens, notifySessionExpired, replaceRefreshedTokens } from './token-store';

/** The API that holds accounts, libraries and search. The catalog address is the same server. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || process.env.EXPO_PUBLIC_CATALOG_API_URL || '/api/v1').replace(/\/+$/, '');

export const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

const WRITE_METHODS = new Set(['post', 'put', 'patch', 'delete']);

api.interceptors.request.use((config) => {
  const { token } = getTokens();

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }

  // A change sent while the page is closing goes with keepalive, so the browser finishes it even
  // though the page is gone before the answer comes.
  if (isClosing() && WRITE_METHODS.has((config.method ?? 'get').toLowerCase()) && typeof fetch === 'function' && typeof document !== 'undefined') {
    config.adapter = 'fetch';
    config.fetchOptions = { ...config.fetchOptions, keepalive: true };
  }

  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

/** Gives back the new access token, `ended` when the sign-in is over, or null to try again later. */
let refreshing: Promise<string | 'ended' | null> | null = null;

const exchange = async (refreshToken: string): Promise<TokenPair> => {
  const response = await axios.post<ApiEnvelope<TokenPair>>(`${API_URL}/auth/refresh`, { refreshToken }, { timeout: 15_000 });
  const pair = response.data.data;

  if (!pair?.token || !pair.refreshToken) {
    throw new Error('The refresh answer had no tokens.');
  }

  return pair;
};

const refreshToken = async (): Promise<string | 'ended' | null> => {
  const outcome = await refreshSession({
    currentRefreshToken: () => getTokens().refreshToken,
    readStored: readStoredSession,
    writeStored: writeStoredTokens,
    exchange,
    withLock: withRefreshLock,
  });

  if (outcome.kind === 'refreshed') {
    // The server rotates the refresh token on every use, so the old one is spent from here on.
    replaceRefreshedTokens(outcome.tokens);

    return outcome.tokens.token;
  }

  return outcome.kind === 'ended' ? 'ended' : null;
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiEnvelope<unknown>>) => {
    const original = error.config as RetriableConfig | undefined;

    if (error.response?.status === 401 && original && !original._retried && !original.url?.includes('/auth/')) {
      original._retried = true;

      const { token: latest } = getTokens();

      // Sent before another request (or tab) refreshed: the newer token is already here.
      if (latest && original.headers.get('Authorization') !== `Bearer ${latest}`) {
        original.headers.set('Authorization', `Bearer ${latest}`);

        return api.request(original);
      }

      refreshing = refreshing ?? refreshToken().finally(() => {
        refreshing = null;
      });

      const token = await refreshing;

      if (token === 'ended') {
        notifySessionExpired();
      } else if (token) {
        original.headers.set('Authorization', `Bearer ${token}`);

        return api.request(original);
      }

      // Otherwise the server could not be reached: the session stays and the next request tries again.
    }

    return Promise.reject(error);
  },
);

/** Turns any thrown value into the API's error shape, so screens show one kind of message. */
export const toApiError = (error: unknown): ApiError => {
  if (error instanceof AxiosError) {
    const envelope = error.response?.data as ApiEnvelope<unknown> | undefined;

    if (envelope?.error) {
      return envelope.error;
    }

    if (!error.response) {
      return { code: 'NETWORK', message: 'We could not reach My Fav to Watch. Check your connection and try again.' };
    }
  }

  return { code: 'UNKNOWN', message: 'Something went wrong. Please try again.' };
};
