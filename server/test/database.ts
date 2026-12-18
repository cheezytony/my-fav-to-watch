import { createDataSource } from '../src/database/data-source.js';
import { MediaItemEntity } from '../src/media/media-item.entity.js';

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/** Drops everything in the test database and runs the migrations, as a deploy would. */
export const resetDatabase = async (): Promise<void> => {
  const dataSource = createDataSource(TEST_DATABASE_URL as string);

  await dataSource.initialize();

  try {
    await dataSource.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await dataSource.runMigrations({ transaction: 'all' });
    await dataSource.getRepository(MediaItemEntity).insert(
      ['tmm_954', 'tmm_56292', 'mbr_made-in-lagos'].map((id, index) => ({
        id,
        kind: index < 2 ? 'movie' : 'album',
        title: ['Mission: Impossible', 'Mission: Impossible - Ghost Protocol', 'Made in Lagos'][index],
        creator: ['Brian De Palma', 'Brad Bird', 'Wizkid'][index],
        cast: null,
        album: null,
        year: [1996, 2011, 2020][index],
        genres: ['Action'],
        country: index < 2 ? 'US' : 'NG',
        detail: '',
        imageUrl: null,
        source: index < 2 ? 'tmdb' : 'musicbrainz',
      })),
    );
  } finally {
    await dataSource.destroy();
  }
};
