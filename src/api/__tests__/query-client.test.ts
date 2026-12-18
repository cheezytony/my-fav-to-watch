import type { Query } from '@tanstack/react-query';
import { shouldKeepOnDevice } from '../query-client';

const query = (queryKey: unknown[], status: 'success' | 'error' | 'pending'): Query =>
  ({ queryKey, state: { status } }) as unknown as Query;

describe('shouldKeepOnDevice', () => {
  it('keeps the user’s own data once it has loaded', () => {
    expect(shouldKeepOnDevice(query(['library', 'list', { kind: 'all' }], 'success'))).toBe(true);
    expect(shouldKeepOnDevice(query(['playlists', 'detail', 'p1'], 'success'))).toBe(true);
  });

  it('skips catalog searches and anything that has not loaded', () => {
    expect(shouldKeepOnDevice(query(['catalog', { q: 'heat' }], 'success'))).toBe(false);
    expect(shouldKeepOnDevice(query(['library', 'list', { kind: 'all' }], 'error'))).toBe(false);
    expect(shouldKeepOnDevice(query(['me'], 'pending'))).toBe(false);
  });
});
