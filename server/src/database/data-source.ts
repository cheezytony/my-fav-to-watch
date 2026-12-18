import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { databaseOptions } from './database-options.js';

/**
 * The connection the migration and seed scripts use, read straight from the environment because
 * they run outside Nest. Run them with `node --env-file=.env` locally.
 */
export const createDataSource = (url = process.env.DATABASE_URL): DataSource => {
  if (!url) {
    throw new Error('DATABASE_URL is not set.');
  }

  const ssl = process.env.DATABASE_SSL;

  return new DataSource(databaseOptions({ url, ssl: ssl === 'require' || ssl === 'off' ? ssl : 'auto', poolMax: 2 }));
};

/** For the TypeORM CLI: `typeorm migration:generate -d dist/database/data-source.js`. */
export default createDataSource(process.env.DATABASE_URL ?? 'postgres://localhost/unset');
