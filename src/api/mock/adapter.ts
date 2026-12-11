import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { AxiosError, AxiosHeaders } from 'axios';
import { dispatch } from './routes';

const LATENCY_MS = 260;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const parseBody = (data: unknown): Record<string, unknown> => {
  if (!data) {
    return {};
  }

  if (typeof data === 'string') {
    try {
      return JSON.parse(data) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  return data as Record<string, unknown>;
};

/**
 * Serves /api/v1 requests from the in-memory mock database, shaped exactly like the
 * NestJS { data, meta, error } envelope, so screens and hooks don't change when a real API exists.
 */
export const mockAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
  const url = new URL(config.url ?? '/', 'http://mock.local');
  const query: Record<string, string> = {};

  url.searchParams.forEach((value, key) => {
    query[key] = value;
  });
  Object.entries((config.params ?? {}) as Record<string, unknown>).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      query[key] = String(value);
    }
  });

  const authorization = AxiosHeaders.from(config.headers).get('Authorization');
  const token = typeof authorization === 'string' ? authorization.replace(/^Bearer\s+/i, '') : null;

  await wait(process.env.NODE_ENV === 'test' ? 0 : LATENCY_MS);

  const result = await dispatch({
    method: (config.method ?? 'get').toUpperCase(),
    path: url.pathname.replace(/^\/api\/v1/, '') || '/',
    query,
    body: parseBody(config.data),
    token,
  });

  const response: AxiosResponse = {
    data: { data: result.data, meta: result.meta, error: result.error },
    status: result.status,
    statusText: String(result.status),
    headers: {},
    config,
    request: {},
  };

  if (result.status >= 400) {
    throw new AxiosError(result.error?.message ?? 'Request failed', String(result.status), config, {}, response);
  }

  return response;
};
