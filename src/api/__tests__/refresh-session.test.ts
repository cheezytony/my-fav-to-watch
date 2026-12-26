import { AxiosError, type AxiosResponse } from 'axios';
import { refreshSession, type RefreshDeps, type TokenPair } from '@/api/refresh-session';

const httpError = (status: number): AxiosError =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, null, { status } as AxiosResponse);

/** A device with one stored pair, shared by tabs that refresh through one lock. */
const makeDevice = (exchange: (refreshToken: string) => Promise<TokenPair>): { stored: TokenPair | null; tab: (current: string) => RefreshDeps } => {
  const device: { stored: TokenPair | null; tab: (current: string) => RefreshDeps } = {
    stored: { token: 'a0', refreshToken: 'r0' },
    tab: (current) => ({
      currentRefreshToken: () => current,
      readStored: async () => device.stored,
      writeStored: async (tokens) => {
        device.stored = tokens;
      },
      exchange,
      withLock: (task) => {
        const run = queue.then(task);

        queue = run.then(
          () => undefined,
          () => undefined,
        );

        return run;
      },
    }),
  };
  let queue: Promise<unknown> = Promise.resolve();

  return device;
};

describe('refreshing a session shared by several tabs', () => {
  it('spends the refresh token once when two tabs refresh at the same moment', async () => {
    const exchange = jest.fn(async (refreshToken: string) => ({ token: `a-${refreshToken}`, refreshToken: `${refreshToken}+` }));
    const device = makeDevice(exchange);

    const [tabA, tabB] = await Promise.all([refreshSession(device.tab('r0')), refreshSession(device.tab('r0'))]);

    expect(exchange).toHaveBeenCalledTimes(1);
    expect(tabA).toEqual({ kind: 'refreshed', tokens: { token: 'a-r0', refreshToken: 'r0+' } });
    expect(tabB).toEqual(tabA);
    expect(device.stored).toEqual({ token: 'a-r0', refreshToken: 'r0+' });
  });

  it('ends the session only when the server says it is over', async () => {
    const ended = makeDevice(async () => {
      throw httpError(401);
    });

    await expect(refreshSession(ended.tab('r0'))).resolves.toEqual({ kind: 'ended' });

    const down = makeDevice(async () => {
      throw httpError(503);
    });

    await expect(refreshSession(down.tab('r0'))).resolves.toEqual({ kind: 'unavailable' });

    const offline = makeDevice(async () => {
      throw new AxiosError('Network Error', 'ERR_NETWORK');
    });

    await expect(refreshSession(offline.tab('r0'))).resolves.toEqual({ kind: 'unavailable' });
    expect(offline.stored).toEqual({ token: 'a0', refreshToken: 'r0' });
  });

  it('has nothing to refresh without a refresh token', async () => {
    const exchange = jest.fn();

    await expect(refreshSession({ ...makeDevice(exchange).tab('r0'), currentRefreshToken: () => null })).resolves.toEqual({ kind: 'ended' });
    expect(exchange).not.toHaveBeenCalled();
  });
});
