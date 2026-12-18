import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import type { ApiEnvelope, ApiError } from '@/types';
import { getTokens, notifySessionExpired, replaceRefreshedTokens } from './token-store';

/** The API that holds accounts, libraries and search. The catalog address is the same server. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || process.env.EXPO_PUBLIC_CATALOG_API_URL || '/api/v1').replace(/\/+$/, '');

export const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const { token } = getTokens();

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }

  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

let refreshing: Promise<string | null> | null = null;

const refreshToken = async (): Promise<string | null> => {
  const { refreshToken: current } = getTokens();

  if (!current) {
    return null;
  }

  try {
    const response = await axios.post<ApiEnvelope<{ token: string; refreshToken: string }>>(`${API_URL}/auth/refresh`, {
      refreshToken: current,
    });
    const pair = response.data.data;

    if (!pair?.token || !pair.refreshToken) {
      return null;
    }

    // The server rotates the refresh token on every use, so the old one is dead from here on.
    replaceRefreshedTokens({ token: pair.token, refreshToken: pair.refreshToken });

    return pair.token;
  } catch {
    return null;
  }
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiEnvelope<unknown>>) => {
    const original = error.config as RetriableConfig | undefined;

    if (error.response?.status === 401 && original && !original._retried && !original.url?.includes('/auth/')) {
      original._retried = true;
      refreshing = refreshing ?? refreshToken().finally(() => {
        refreshing = null;
      });

      const token = await refreshing;

      if (token) {
        original.headers.set('Authorization', `Bearer ${token}`);

        return api.request(original);
      }

      notifySessionExpired();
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
