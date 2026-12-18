import axios, { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { api } from '@/api/client';
import { getTokens, setTokens, setTokensRefreshedHandler } from '@/api/token-store';

const unauthorized = (config: InternalAxiosRequestConfig): AxiosError =>
  new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, null, {
    status: 401,
    statusText: 'Unauthorized',
    headers: {},
    config,
    data: { data: null, meta: null, error: { code: 'UNAUTHORIZED', message: 'Sign in again.' } },
  });

afterEach(() => {
  jest.restoreAllMocks();
  setTokensRefreshedHandler(null);
  setTokens({ token: null, refreshToken: null });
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
    expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/refresh$/), { refreshToken: 'old-refresh' });
    expect(getTokens()).toEqual({ token: 'new-access', refreshToken: 'new-refresh' });
    expect(refreshed).toHaveBeenCalledWith({ token: 'new-access', refreshToken: 'new-refresh' });
    expect(adapter.mock.calls[1]?.[0].headers.get('Authorization')).toBe('Bearer new-access');
  });
});
