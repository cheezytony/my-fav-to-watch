import type { DataSourceOptions } from 'typeorm';
import { ENTITIES } from './entities.js';
import { MIGRATIONS } from './migrations/index.js';
import { SnakeNamingStrategy } from './snake-naming.strategy.js';

export type DatabaseSettings = {
  url: string;
  ssl: 'auto' | 'require' | 'off';
  poolMax: number;
};

const isLocalHost = (url: string): boolean => {
  const { hostname } = new URL(url);

  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
};

/** TLS unless it is switched off or, on auto, the database runs on this machine. */
export const useTls = ({ url, ssl }: Pick<DatabaseSettings, 'url' | 'ssl'>): boolean =>
  ssl === 'require' || (ssl === 'auto' && !isLocalHost(url));

/**
 * One place for the connection the app and the migration script share. The schema only ever
 * changes through migrations: synchronize stays off everywhere.
 */
export const databaseOptions = (settings: DatabaseSettings): DataSourceOptions => ({
  type: 'postgres',
  url: settings.url,
  ssl: useTls(settings) ? { rejectUnauthorized: true } : false,
  entities: ENTITIES,
  migrations: MIGRATIONS,
  migrationsTableName: 'migrations',
  namingStrategy: new SnakeNamingStrategy(),
  // Postgres 13+ has gen_random_uuid() built in, so no extension needs installing.
  uuidExtension: 'pgcrypto',
  synchronize: false,
  migrationsRun: false,
  extra: { max: settings.poolMax, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 },
});
