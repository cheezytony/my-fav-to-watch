import 'reflect-metadata';
import { faker } from '@faker-js/faker';
import { In, Like } from 'typeorm';
import { createRootLogger } from '../common/logging/logger.js';
import { GroupMemberEntity } from '../groups/group-member.entity.js';
import { GroupEntity } from '../groups/group.entity.js';
import { makeInviteCode } from '../invites/invite-code.js';
import { LibraryEntryEntity, ENTRY_STATUSES } from '../library/library-entry.entity.js';
import { pickPalette } from '../media/cover-style.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { PlaylistItemEntity } from '../playlists/playlist-item.entity.js';
import { PlaylistMemberEntity } from '../playlists/playlist-member.entity.js';
import { PlaylistEntity } from '../playlists/playlist.entity.js';
import { UserEntity } from '../users/user.entity.js';
import { createDataSource } from './data-source.js';

/**
 * npm run seed -- --essential   reference data every environment needs (none yet: titles come
 *                               from catalog search as people use it)
 * npm run seed -- --demo        made-up people, libraries, playlists and a group for local work.
 *                               Removes the previous demo data first. Refuses in production.
 */
const args = new Set(process.argv.slice(2));
const log = createRootLogger(process.env.LOG_LEVEL ?? 'info', false);

/** Every demo person's handle starts with this, which is how a reseed finds the old ones. */
const DEMO_HANDLE_PREFIX = 'demo.';

const DEMO_TITLES: Partial<MediaItemEntity>[] = [
  {
    id: 'tmm_954',
    kind: 'movie',
    title: 'Mission: Impossible',
    creator: 'Brian De Palma',
    cast: ['Tom Cruise'],
    year: 1996,
    genres: ['Action', 'Thriller'],
    country: 'US',
    detail: '1h 50m',
  },
  {
    id: 'tmm_56292',
    kind: 'movie',
    title: 'Mission: Impossible - Ghost Protocol',
    creator: 'Brad Bird',
    cast: ['Tom Cruise'],
    year: 2011,
    genres: ['Action'],
    country: 'US',
    detail: '2h 13m',
  },
  {
    id: 'tmm_603',
    kind: 'movie',
    title: 'The Matrix',
    creator: 'Lana Wachowski',
    cast: ['Keanu Reeves'],
    year: 1999,
    genres: ['Action', 'Science Fiction'],
    country: 'US',
    detail: '2h 16m',
  },
  {
    id: 'tmt_1396',
    kind: 'show',
    title: 'Breaking Bad',
    creator: 'Vince Gilligan',
    cast: ['Bryan Cranston'],
    year: 2008,
    genres: ['Drama', 'Crime'],
    country: 'US',
    detail: '5 seasons',
  },
  {
    id: 'tmt_66732',
    kind: 'show',
    title: 'Stranger Things',
    creator: 'The Duffer Brothers',
    cast: ['Millie Bobby Brown'],
    year: 2016,
    genres: ['Drama', 'Mystery'],
    country: 'US',
    detail: '4 seasons',
  },
  {
    id: 'ita_1534318961',
    kind: 'album',
    title: 'Made in Lagos',
    creator: 'Wizkid',
    year: 2020,
    genres: ['Afrobeats'],
    country: 'NG',
    detail: '14 tracks',
  },
  {
    id: 'ita_1500951604',
    kind: 'album',
    title: 'Future Nostalgia',
    creator: 'Dua Lipa',
    year: 2020,
    genres: ['Pop'],
    country: 'GB',
    detail: '11 tracks',
  },
  {
    id: 'itt_1534318975',
    kind: 'track',
    title: 'Essence',
    creator: 'Wizkid feat. Tems',
    album: 'Made in Lagos',
    year: 2020,
    genres: ['Afrobeats'],
    country: 'NG',
    detail: '4:08',
  },
].map((item) => ({ cast: null, album: null, imageUrl: null, source: 'demo', ...item }));

const seedEssential = (): void => {
  log.info('No essential reference data to seed yet.');
};

const seedDemo = async (): Promise<void> => {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
    throw new Error('Demo data is never seeded in production.');
  }

  faker.seed(20261218);

  const dataSource = await createDataSource().initialize();

  try {
    await dataSource.transaction(async (manager) => {
      const users = manager.getRepository(UserEntity);
      const old = await users.find({
        select: { id: true },
        where: { handle: Like(`${DEMO_HANDLE_PREFIX}%`) },
        withDeleted: true,
      });
      const oldIds = old.map((row) => row.id);

      // Hard deletes: cascades take their libraries, memberships, tokens and notes with them.
      if (oldIds.length) {
        await manager.getRepository(PlaylistEntity).delete({ ownerId: In(oldIds) });
        await manager.getRepository(GroupEntity).delete({ ownerId: In(oldIds) });
        await users.delete({ id: In(oldIds) });
      }

      await manager.getRepository(MediaItemEntity).upsert(DEMO_TITLES, ['id']);

      const people = await users.save(
        Array.from({ length: 6 }, (_unused, index) => {
          const name = faker.person.fullName();
          const handle =
            `${DEMO_HANDLE_PREFIX}${faker.internet
              .username()
              .toLowerCase()
              .replace(/[^a-z0-9_.]/g, '')}`.slice(0, 20) + index;

          return users.create({
            handle,
            name,
            bio: faker.lorem.sentence({ min: 4, max: 10 }).slice(0, 160),
            email: null,
            passwordHash: null,
            favoriteGenres: faker.helpers.arrayElements(['Action', 'Drama', 'Afrobeats', 'Pop', 'Thriller'], {
              min: 1,
              max: 3,
            }),
            avatarPalette: pickPalette(handle),
            isProfilePublic: index !== 5,
          });
        }),
      );

      await manager.getRepository(LibraryEntryEntity).insert(
        people.flatMap((person) =>
          faker.helpers.arrayElements(DEMO_TITLES, { min: 2, max: 5 }).map((title) => ({
            userId: person.id,
            itemId: title.id as string,
            status: faker.helpers.arrayElement(ENTRY_STATUSES),
            rating: faker.number.int({ min: 0, max: 5 }),
            note: '',
            isPublic: true,
          })),
        ),
      );

      const [owner, ...others] = people;
      const group = await manager.getRepository(GroupEntity).save({
        name: 'Demo film club',
        description: 'Made by the demo seed.',
        visibility: 'public',
        ownerId: owner.id,
        inviteCode: makeInviteCode(),
        palette: pickPalette('Demo film club'),
      });

      await manager
        .getRepository(GroupMemberEntity)
        .insert(
          people.slice(0, 4).map((person, index) => ({ groupId: group.id, userId: person.id, canEdit: index < 2 })),
        );

      const playlist = await manager.getRepository(PlaylistEntity).save({
        title: 'Friday movies',
        description: 'Made by the demo seed.',
        visibility: 'public',
        ownerId: owner.id,
        inviteCode: makeInviteCode(),
        palette: pickPalette('Friday movies'),
        groupId: group.id,
      });

      await manager.getRepository(PlaylistMemberEntity).insert(
        [owner, ...others.slice(0, 2)].map((person, index) => ({
          playlistId: playlist.id,
          userId: person.id,
          canEdit: index < 2,
        })),
      );
      await manager.getRepository(PlaylistItemEntity).insert(
        DEMO_TITLES.filter((title) => title.kind === 'movie').map((title, position) => ({
          playlistId: playlist.id,
          itemId: title.id as string,
          position,
          addedById: owner.id,
        })),
      );

      log.info(
        {
          people: people.length,
          removed: oldIds.length,
          groupCode: group.inviteCode,
          playlistCode: playlist.inviteCode,
        },
        'Seeded demo data.',
      );
    });
  } finally {
    await dataSource.destroy();
  }
};

if (!args.has('--essential') && !args.has('--demo')) {
  log.error('Pass --essential, --demo or both.');
  process.exitCode = 1;
} else {
  if (args.has('--essential')) {
    seedEssential();
  }

  if (args.has('--demo')) {
    await seedDemo();
  }
}
