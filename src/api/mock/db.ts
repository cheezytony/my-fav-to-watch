import AsyncStorage from '@react-native-async-storage/async-storage';
import type { EntryStatus, MediaItem, User, Visibility } from '@/types';
import { SEED_CATALOG } from './seed-catalog';

export type EntryRecord = {
  id: string;
  userId: string;
  itemId: string;
  status: EntryStatus;
  rating: number;
  note: string;
  isPublic: boolean;
  addedAt: string;
};

export type PlaylistRecord = {
  id: string;
  title: string;
  description: string;
  visibility: Visibility;
  ownerId: string;
  memberIds: string[];
  itemIds: string[];
  inviteCode: string;
  palette: [string, string];
  groupId: string | null;
  updatedAt: string;
};

export type GroupRecord = {
  id: string;
  name: string;
  description: string;
  visibility: Visibility;
  ownerId: string;
  memberIds: string[];
  inviteCode: string;
  palette: [string, string];
  createdAt: string;
};

export type NotificationRecord = {
  id: string;
  userId: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  link: string | null;
};

export type DbState = {
  version: number;
  users: User[];
  catalog: MediaItem[];
  entries: EntryRecord[];
  playlists: PlaylistRecord[];
  groups: GroupRecord[];
  notifications: NotificationRecord[];
  sessions: Record<string, string>;
  refreshTokens: Record<string, string>;
};

const STORAGE_KEY = 'my-fav-to-watch:mock-db';
const DB_VERSION = 2;

const daysAgo = (days: number): string => new Date(Date.now() - days * 86_400_000).toISOString();

const friend = (id: string, handle: string, name: string, bio: string, palette: [string, string], genres: string[]): User => ({
  id,
  handle,
  name,
  bio,
  favoriteGenres: genres,
  avatarPalette: palette,
  isProfilePublic: true,
  createdAt: daysAgo(200),
});

const entry = (id: string, userId: string, itemIndex: number, status: EntryStatus, rating: number, note: string, ago: number): EntryRecord => ({
  id,
  userId,
  itemId: SEED_CATALOG[itemIndex].id,
  status,
  rating,
  note,
  isPublic: true,
  addedAt: daysAgo(ago),
});

export const createSeedState = (): DbState => ({
  version: DB_VERSION,
  users: [
    friend('user_maya', 'maya', 'Maya Okafor', 'Rewatching Ghibli every winter. Afrobeats in the kitchen.', ['#FF8FAB', '#FFC21A'], ['Animation', 'Afrobeats']),
    friend('user_tobi', 'tobi', 'Tobi Adeyemi', 'Sunday is for long albums and longer films.', ['#18A957', '#FFC21A'], ['Drama', 'Jazz']),
    friend('user_jules', 'jules', 'Jules Martin', 'Comfort shows only, no notes.', ['#B49BFF', '#FF8FAB'], ['Comedy', 'R&B']),
    friend('user_sam', 'sam', 'Sam Rivera', 'Sci-fi apologist. Will send you a playlist.', ['#2D6CDF', '#FF7A1A'], ['Sci-fi', 'Rock']),
  ],
  catalog: SEED_CATALOG,
  entries: [
    entry('entry_m1', 'user_maya', 0, 'finished', 5, 'Still the best bathhouse.', 3),
    entry('entry_m2', 'user_maya', 24, 'on-repeat', 5, 'Kitchen album forever.', 5),
    entry('entry_m3', 'user_maya', 8, 'finished', 4, '', 9),
    entry('entry_m4', 'user_maya', 13, 'in-progress', 4, 'Season 3 now.', 1),
    entry('entry_m5', 'user_maya', 30, 'on-repeat', 5, '', 2),
    entry('entry_t1', 'user_tobi', 1, 'finished', 5, 'Sat in silence after.', 4),
    entry('entry_t2', 'user_tobi', 29, 'on-repeat', 5, '', 12),
    entry('entry_t3', 'user_tobi', 5, 'finished', 5, '', 30),
    entry('entry_t4', 'user_tobi', 12, 'finished', 4, 'Yes chef.', 7),
    entry('entry_j1', 'user_jules', 15, 'finished', 5, '', 6),
    entry('entry_j2', 'user_jules', 17, 'finished', 4, 'Believe.', 20),
    entry('entry_j3', 'user_jules', 28, 'on-repeat', 5, '', 2),
    entry('entry_s1', 'user_sam', 7, 'finished', 5, 'Heptapods!', 8),
    entry('entry_s2', 'user_sam', 14, 'in-progress', 5, '', 1),
    entry('entry_s3', 'user_sam', 26, 'on-repeat', 4, '', 15),
  ],
  playlists: [
    {
      id: 'pl_movie_night',
      title: 'Friday movie night',
      description: 'One pick each, popcorn mandatory.',
      visibility: 'public',
      ownerId: 'user_maya',
      memberIds: ['user_maya', 'user_tobi', 'user_jules'],
      itemIds: [SEED_CATALOG[0].id, SEED_CATALOG[6].id, SEED_CATALOG[4].id, SEED_CATALOG[2].id],
      inviteCode: 'FRDY-MVIE',
      palette: ['#FF4D2E', '#FFC21A'],
      groupId: 'grp_house',
      updatedAt: daysAgo(1),
    },
    {
      id: 'pl_comfort',
      title: 'Comfort shows',
      description: 'For when the week was a lot.',
      visibility: 'private',
      ownerId: 'user_jules',
      memberIds: ['user_jules', 'user_maya'],
      itemIds: [SEED_CATALOG[13].id, SEED_CATALOG[17].id, SEED_CATALOG[19].id, SEED_CATALOG[15].id],
      inviteCode: 'CMFT-SHWS',
      palette: ['#B49BFF', '#FF8FAB'],
      groupId: null,
      updatedAt: daysAgo(3),
    },
    {
      id: 'pl_afro',
      title: 'Afrobeats on the balcony',
      description: 'Golden hour only.',
      visibility: 'public',
      ownerId: 'user_tobi',
      memberIds: ['user_tobi', 'user_maya'],
      itemIds: [SEED_CATALOG[30].id, SEED_CATALOG[34].id, SEED_CATALOG[37].id, SEED_CATALOG[24].id, SEED_CATALOG[27].id],
      inviteCode: 'AFRO-BLCN',
      palette: ['#18A957', '#FFC21A'],
      groupId: 'grp_afro',
      updatedAt: daysAgo(2),
    },
    {
      id: 'pl_scifi',
      title: 'Big ideas, small budgets',
      description: 'Sam insists you watch these.',
      visibility: 'public',
      ownerId: 'user_sam',
      memberIds: ['user_sam'],
      itemIds: [SEED_CATALOG[7].id, SEED_CATALOG[14].id, SEED_CATALOG[2].id],
      inviteCode: 'SCFI-BGID',
      palette: ['#2D6CDF', '#FF7A1A'],
      groupId: null,
      updatedAt: daysAgo(10),
    },
  ],
  groups: [
    {
      id: 'grp_house',
      name: 'House 14',
      description: 'Flatmates and whoever is on the couch.',
      visibility: 'private',
      ownerId: 'user_maya',
      memberIds: ['user_maya', 'user_tobi', 'user_jules'],
      inviteCode: 'HOUS-E14X',
      palette: ['#FF8FAB', '#FFC21A'],
      createdAt: daysAgo(90),
    },
    {
      id: 'grp_afro',
      name: 'Afrobeats circle',
      description: 'New drops every Friday.',
      visibility: 'public',
      ownerId: 'user_tobi',
      memberIds: ['user_tobi', 'user_maya', 'user_sam'],
      inviteCode: 'AFRO-CRCL',
      palette: ['#18A957', '#FFC21A'],
      createdAt: daysAgo(60),
    },
  ],
  notifications: [],
  sessions: {},
  refreshTokens: {},
});

let state: DbState | null = null;

/** Keeps saved data across catalog changes: version 1 lacked cast and album credits. */
const migrate = (saved: DbState): DbState => {
  if (saved.version === DB_VERSION) {
    return saved;
  }

  if (saved.version === 1) {
    return { ...saved, version: DB_VERSION, catalog: SEED_CATALOG };
  }

  return createSeedState();
};

export const getDb = async (): Promise<DbState> => {
  if (state) {
    return state;
  }

  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as DbState) : null;

    state = parsed ? migrate(parsed) : createSeedState();
  } catch {
    // Storage can be unavailable, for example in a sandboxed web preview. The app still runs in memory.
    state = createSeedState();
  }

  return state;
};

export const persistDb = async (): Promise<void> => {
  if (!state) {
    return;
  }

  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore: in-memory state is still correct for this visit.
  }
};

export const resetDb = async (): Promise<void> => {
  state = createSeedState();

  await persistDb();
};

/** Test helper: start from a fresh seed without touching storage. */
export const setDbForTests = (next: DbState): void => {
  state = next;
};
