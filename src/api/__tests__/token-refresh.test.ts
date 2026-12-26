import AsyncStorage from '@react-native-async-storage/async-storage';
import axios, { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { api } from '@/api/client';
import { readStoredSession, writeStoredSession } from '@/api/session-storage';
import { getTokens, setSessionExpiredHandler, setTokens, setTokensRefreshedHandler } from '@/api/token-store';
import type { User } from '@/types';

const unauthorized = (config: InternalAxiosRequestConfig): AxiosError =>
  new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, null, {
    status: 401,
    statusText: 'Unauthorized',
    headers: {},
    config,
    data: { data: null, meta: null, error: { code: 'UNAUTHORIZED', message: 'Sign in again.' } },
  });

const ok = (config: InternalAxiosRequestConfig) => ({
  data: { data: { ok: true }, meta: null, error: null },
  status: 200,
  statusText: 'OK',
  headers: new AxiosHeaders(),
  config,
});

/** Fails the first call with 401, then answers. */
const expiredOnce = (): jest.Mock => {
  let calls = 0;

  return jest.fn(async (config: InternalAxiosRequestConfig) => {
    calls += 1;

    if (calls === 1) {
      throw unauthorized(config);
    }

    return ok(config);
  });
};

const user = { id: 'u1', handle: 'ada', name: 'Ada' } as User;

afterEach(async () => {
  jest.restoreAllMocks();
  setTokensRefreshedHandler(null);
  setSessionExpiredHandler(null);
  setTokens({ token: null, refreshToken: null });
  await AsyncStorage.clear();
});

describe('refreshing an expired session', () => {
  it('stores and reports the rotated refresh token, then retries the request', async () => {
    setTokens({ token: 'old-access', refreshToken: 'old-refresh' });
    const refreshed = jest.fn();

    setTokensRefreshedHandler(refreshed);
    jest.spyOn(axios, 'post').mockResolvedValue({ data: { data: { token: 'new-access', refreshToken: 'new-refresh' }, meta: null, error: null } });

    let calls = 0;
    const adapter = jest.fn(async (config: InternalAxiosRequestConfig) => {
      calls += 1;

      if (calls === 1) {
        throw unauthorized(config);
      }

      return { data: { data: { ok: true }, meta: null, error: null }, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config };
    });

    const response = await api.get('/library', { adapter });

    expect(response.data.data).toEqual({ ok: true });
    expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/refresh$/), { refreshToken: 'old-refresh' }, expect.anything());
    expect(getTokens()).toEqual({ token: 'new-access', refreshToken: 'new-refresh' });
    expect(refreshed).toHaveBeenCalledWith({ token: 'new-access', refreshToken: 'new-refresh' });
    expect(adapter.mock.calls[1]?.[0].headers.get('Authorization')).toBe('Bearer new-access');
  });

  it('saves the rotated pair to the device so the next visit starts with it', async () => {
    await writeStoredSession({ token: 'old-access', refreshToken: 'old-refresh', user });
    setTokens({ token: 'old-access', refreshToken: 'old-refresh' });
    jest.spyOn(axios, 'post').mockResolvedValue({ data: { data: { token: 'new-access', refreshToken: 'new-refresh' }, meta: null, error: null } });

    await api.get('/library', { adapter: expiredOnce() });

    expect(await readStoredSession()).toEqual({ token: 'new-access', refreshToken: 'new-refresh', user });
  });

  it('takes the pair another tab already rotated instead of spending the old token', async () => {
    await writeStoredSession({ token: 'tab-b-access', refreshToken: 'tab-b-refresh', user });
    setTokens({ token: 'old-access', refreshToken: 'old-refresh' });
    jest.spyOn(axios, 'post');

    const adapter = expiredOnce();

    await api.get('/library', { adapter });

    expect(axios.post).not.toHaveBeenCalled();
    expect(getTokens()).toEqual({ token: 'tab-b-access', refreshToken: 'tab-b-refresh' });
    expect(adapter.mock.calls[1]?.[0].headers.get('Authorization')).toBe('Bearer tab-b-access');
  });

  it('keeps the session when the server cannot be reached, and ends it when the server says so', async () => {
    const expired = jest.fn();

    setSessionExpiredHandler(expired);
    setTokens({ token: 'old-access', refreshToken: 'old-refresh' });
    jest.spyOn(axios, 'post').mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'));

    await expect(api.get('/library', { adapter: expiredOnce() })).rejects.toBeInstanceOf(AxiosError);
    expect(expired).not.toHaveBeenCalled();
    expect(getTokens().refreshToken).toBe('old-refresh');

    jest.spyOn(axios, 'post').mockRejectedValueOnce(
      new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, null, {
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: null,
      }),
    );

    await expect(api.get('/library', { adapter: expiredOnce() })).rejects.toBeInstanceOf(AxiosError);
    expect(expired).toHaveBeenCalledTimes(1);
  });
});
