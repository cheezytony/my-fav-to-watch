import { Test, type TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { CACHE_STORE, MemoryCacheStore } from '../src/cache/cache-store.js';
import { MUSICBRAINZ_INTERVAL } from '../src/catalog/providers/musicbrainz.client.js';
import { HttpClient } from '../src/common/http/http-client.js';
import { FakeHttpClient } from './fixtures.js';

export type TestApp = { module: TestingModule; http: FakeHttpClient; store: MemoryCacheStore };

/** The real app with its outbound HTTP faked, the cache in memory and no MusicBrainz wait. */
export const createTestModule = async ({ accounts = false }: { accounts?: boolean } = {}): Promise<TestApp> => {
  const http = new FakeHttpClient();
  const store = new MemoryCacheStore();
  const module = await Test.createTestingModule({ imports: [AppModule.forRoot({ accounts })] })
    .overrideProvider(HttpClient)
    .useValue(http)
    .overrideProvider(CACHE_STORE)
    .useValue(store)
    .overrideProvider(MUSICBRAINZ_INTERVAL)
    .useValue(0)
    .compile();

  return { module, http, store };
};
