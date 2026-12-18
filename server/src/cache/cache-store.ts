/** The few Redis operations the cache needs, so tests can run on memory. */
export type CacheStoreKind = 'redis' | 'memory';

export type CacheStore = {
  readonly kind: CacheStoreKind;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  ping(): Promise<boolean>;
};

export const CACHE_STORE = Symbol('CACHE_STORE');

export class MemoryCacheStore implements CacheStore {
  readonly kind = 'memory' as const;

  private readonly entries = new Map<string, { value: string; expiresAt: number }>();

  async get(key: string): Promise<string | null> {
    const entry = this.entries.get(key);

    if (!entry || entry.expiresAt <= Date.now()) {
      this.entries.delete(key);

      return null;
    }

    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    this.entries.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async ping(): Promise<boolean> {
    return true;
  }

  keys(): string[] {
    return [...this.entries.keys()];
  }
}
