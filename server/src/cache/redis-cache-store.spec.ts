import type { AppLogger } from '../common/logging/app-logger.js';
import { RedisCacheStore } from './redis-cache-store.js';

const logger = { warn: () => undefined, log: () => undefined } as unknown as AppLogger;
/** Set REDIS_TEST_URL (for example redis://127.0.0.1:6379) to run the tests that need a real Redis. */
const REDIS_TEST_URL = process.env.REDIS_TEST_URL;
const withRedis = REDIS_TEST_URL ? it : it.skip;

describe('RedisCacheStore', () => {
  let store: RedisCacheStore | undefined;

  afterEach(async () => {
    await store?.onModuleDestroy();
    store = undefined;
  });

  it('reports down within the time limit when Redis cannot be reached', async () => {
    store = new RedisCacheStore('redis://127.0.0.1:1', logger, 200);
    const started = Date.now();

    expect(await store.ping()).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  it('fails a read within the time limit so the request can go to the source', async () => {
    store = new RedisCacheStore('redis://127.0.0.1:1', logger, 200);

    await expect(store.get('catalog:x')).rejects.toThrow();
  });

  withRedis('answers the first commands on a cold connection', async () => {
    store = new RedisCacheStore(REDIS_TEST_URL as string, logger);

    expect(await store.ping()).toBe(true);

    await store.set('test:cold-start', 'ok', 30);

    expect(await store.get('test:cold-start')).toBe('ok');
  });
});
