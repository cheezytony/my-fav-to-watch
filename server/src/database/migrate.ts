import 'reflect-metadata';
import { createRootLogger } from '../common/logging/logger.js';
import { createDataSource } from './data-source.js';

/**
 * Runs pending migrations, or with --revert undoes the last one.
 * With --deploy it only runs on a Vercel production build that has a database, so preview
 * builds never touch the production schema and a deploy without Postgres still builds.
 */
const args = new Set(process.argv.slice(2));
const log = createRootLogger(process.env.LOG_LEVEL ?? 'info', false);

const run = async (): Promise<void> => {
  if (args.has('--deploy') && (process.env.VERCEL_ENV !== 'production' || !process.env.DATABASE_URL)) {
    log.info('Skipping migrations: only Vercel production builds with DATABASE_URL run them.');

    return;
  }

  const dataSource = await createDataSource().initialize();

  try {
    if (args.has('--revert')) {
      await dataSource.undoLastMigration({ transaction: 'each' });
      log.info('Reverted the last migration.');

      return;
    }

    const applied = await dataSource.runMigrations({ transaction: 'each' });

    log.info(
      applied.length ? `Applied ${applied.map((migration) => migration.name).join(', ')}.` : 'No pending migrations.',
    );
  } finally {
    await dataSource.destroy();
  }
};

await run();
