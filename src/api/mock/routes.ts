import { searchCatalogApi } from '@/api/catalog-api';
import { type CatalogFilters, hasFilters, matchesFilters, parseFilters } from '@/api/catalog-filters';
import { type CatalogKindFilter, connectLiveCatalog, matchScore, normalize, searchLiveCatalog, searchableText } from '@/api/live-catalog';
import type { CatalogSource, EntryStatus, JoinTarget, MediaItem, PublicProfile, Visibility } from '@/types';
import { type DbState, type EntryRecord, type PlaylistRecord, getDb, persistDb } from './db';
import {
  MockHttpError,
  type MockRequest,
  type MockResponse,
  badRequest,
  forbidden,
  makeId,
  makeInviteCode,
  normalizeCode,
  notFound,
  ok,
  paginate,
  requireUser,
} from './http';
import { findUser, toEntry, toGroup, toPlaylist, toPublicUser } from './projections';

type Handler = (request: MockRequest, db: DbState) => MockResponse | Promise<MockResponse>;

type Route = {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
};

const routes: Route[] = [];

const define = (method: string, path: string, handler: Handler): void => {
  const keys: string[] = [];
  const pattern = new RegExp(
    `^${path.replace(/:([a-zA-Z]+)/g, (_match, key: string) => {
      keys.push(key);

      return '([^/]+)';
    })}$`,
  );

  routes.push({ method, pattern, keys, handler });
};

const STATUSES: EntryStatus[] = ['finished', 'in-progress', 'on-repeat'];
const VISIBILITIES: Visibility[] = ['public', 'private'];
const PALETTES: [string, string][] = [
  ['#FF4D2E', '#FFC21A'],
  ['#FF8FAB', '#B49BFF'],
  ['#18A957', '#FFC21A'],
  ['#FF7A1A', '#FF8FAB'],
  ['#B49BFF', '#7FC8FF'],
  ['#FFC21A', '#FF4D2E'],
];

const text = (body: Record<string, unknown>, key: string, max: number, required: boolean): string => {
  const value = body[key];

  if (value === undefined || value === null || value === '') {
    if (required) {
      throw badRequest('Please check the highlighted fields.', { [key]: 'This field is required.' });
    }

    return '';
  }

  if (typeof value !== 'string' || value.trim().length > max) {
    throw badRequest('Please check the highlighted fields.', { [key]: `Use up to ${max} characters.` });
  }

  return value.trim();
};

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], key: string): T => {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw badRequest('Please check the highlighted fields.', { [key]: `Choose one of: ${allowed.join(', ')}.` });
  }

  return value as T;
};

const pickPalette = (seed: string): [string, string] => {
  const sum = seed.split('').reduce((total, char) => total + char.charCodeAt(0), 0);

  return PALETTES[sum % PALETTES.length];
};

const issueSession = (db: DbState, userId: string): { token: string; refreshToken: string } => {
  const token = makeId('tok');
  const refreshToken = makeId('ref');

  db.sessions[token] = userId;
  db.refreshTokens[refreshToken] = userId;

  return { token, refreshToken };
};

/* Auth */

define('POST', '/auth/register', async (request, db) => {
  const name = text(request.body, 'name', 60, true);
  const handle = text(request.body, 'handle', 24, true).toLowerCase();
  const email = text(request.body, 'email', 120, true).toLowerCase();
  const genres = Array.isArray(request.body.favoriteGenres) ? (request.body.favoriteGenres as unknown[]).filter((g): g is string => typeof g === 'string') : [];
  const starterIds = Array.isArray(request.body.starterItemIds) ? (request.body.starterItemIds as unknown[]).filter((g): g is string => typeof g === 'string') : [];

  if (!/^[a-z0-9_.]{3,24}$/.test(handle)) {
    throw badRequest('Please check the highlighted fields.', { handle: 'Use 3 to 24 letters, numbers, dots or underscores.' });
  }

  if (db.users.some((user) => user.handle === handle)) {
    throw new MockHttpError(409, 'HANDLE_TAKEN', 'That handle is taken.', { handle: 'That handle is taken.' });
  }

  const user = {
    id: makeId('user'),
    handle,
    name,
    email,
    bio: '',
    favoriteGenres: genres.slice(0, 8),
    avatarPalette: pickPalette(handle),
    isProfilePublic: true,
    createdAt: new Date().toISOString(),
  };

  db.users.push(user);

  starterIds
    .filter((itemId) => db.catalog.some((item) => item.id === itemId))
    .forEach((itemId, index) => {
      db.entries.push({
        id: makeId('entry'),
        userId: user.id,
        itemId,
        status: 'finished',
        rating: 4,
        note: '',
        isPublic: true,
        addedAt: new Date(Date.now() - index * 1000).toISOString(),
      });
    });

  db.notifications.push({
    id: makeId('ntf'),
    userId: user.id,
    title: 'Welcome to My Fav to Watch',
    body: 'Try the code FRDY-MVIE to join Maya’s Friday movie night.',
    createdAt: new Date().toISOString(),
    read: false,
    link: null,
  });

  const tokens = issueSession(db, user.id);

  await persistDb();

  return ok({ ...tokens, user }, null, 201);
});

define('POST', '/auth/refresh', async (request, db) => {
  const refreshToken = text(request.body, 'refreshToken', 200, true);
  const userId = db.refreshTokens[refreshToken];

  if (!userId) {
    throw new MockHttpError(401, 'UNAUTHORIZED', 'Your session has ended. Please start again.');
  }

  const token = makeId('tok');

  db.sessions[token] = userId;

  await persistDb();

  return ok({ token });
});

/* Me */

define('GET', '/me', (request, db) => ok(findUser(db, requireUser(request))));

define('PATCH', '/me', async (request, db) => {
  const user = findUser(db, requireUser(request));

  if (request.body.name !== undefined) {
    user.name = text(request.body, 'name', 60, true);
  }

  if (request.body.bio !== undefined) {
    user.bio = text(request.body, 'bio', 160, false);
  }

  if (request.body.isProfilePublic !== undefined) {
    user.isProfilePublic = Boolean(request.body.isProfilePublic);
  }

  await persistDb();

  return ok(user);
});

/* Catalog */

/** Every typed word must appear in the title, creator, credits or genres, ignoring case and accents. */
const matchesQuery = (item: MediaItem, words: string[]): boolean => matchScore(words, searchableText(item)) !== null;

const sameTitle = (a: MediaItem, b: MediaItem): boolean => a.kind === b.kind && a.year === b.year && normalize(a.title) === normalize(b.title);

/**
 * Keeps catalog service and live results in the local catalog so library entries and playlists can point at them.
 * A title the built-in catalog already has keeps its local id, so it is never listed twice.
 */
const rememberLiveItems = async (db: DbState, found: MediaItem[]): Promise<MediaItem[]> => {
  const kept = found.map((item) => {
    const local = db.catalog.find((candidate) => candidate.id === item.id || sameTitle(candidate, item));

    if (!local) {
      db.catalog.push(item);

      return item;
    }

    const merged =
      local.id === item.id
        ? item
        : { ...local, cast: local.cast ?? item.cast, album: local.album ?? item.album, imageUrl: local.imageUrl ?? item.imageUrl };

    db.catalog[db.catalog.indexOf(local)] = merged;

    return merged;
  });

  await persistDb();

  // Two results can land on the same local title (an album's clean and explicit editions): list it once.
  return kept.filter((item, index) => kept.findIndex((other) => other.id === item.id) === index);
};

/** Searches the live catalog when the page host provides one; null means use the built-in catalog. */
const searchLive = async (db: DbState, query: string, kind: CatalogKindFilter, filters: CatalogFilters): Promise<MediaItem[] | null> => {
  const live = await connectLiveCatalog();

  if (!live) {
    return null;
  }

  try {
    return await rememberLiveItems(db, await searchLiveCatalog(live, query, kind, filters));
  } catch {
    return null;
  }
};

/** Searches the catalog service when one is set up; null means try the next catalog. */
const searchApi = async (
  db: DbState,
  query: string,
  kind: CatalogKindFilter,
  filters: CatalogFilters,
): Promise<{ rows: MediaItem[]; attribution?: string } | null> => {
  const found = await searchCatalogApi(query, kind, filters);

  if (!found) {
    return null;
  }

  return { rows: await rememberLiveItems(db, found.items), ...(found.attribution ? { attribution: found.attribution } : {}) };
};

define('GET', '/catalog', async (request, db) => {
  const query = (request.query.q ?? '').trim();
  const kind = (request.query.kind ?? 'all') as CatalogKindFilter;
  const filters = parseFilters(request.query);
  const filtered = hasFilters(filters);
  // Catalog service first, then the page's live catalog, then the catalog built into the app.
  // The service needs words to search; filters alone browse the live or built-in catalog.
  const fromApi = query ? await searchApi(db, query, kind, filters) : null;
  const live = (query || filtered) && !fromApi ? await searchLive(db, query, kind, filters) : null;

  if (!query) {
    // Ask for the live catalog early, so it is ready by the time someone types.
    void connectLiveCatalog();
  }

  const words = normalize(query).split(' ').filter(Boolean);
  const rows =
    fromApi?.rows ??
    live ??
    db.catalog.filter((item) => (kind === 'all' || item.kind === kind) && matchesQuery(item, words) && matchesFilters(item, filters));
  const { items, meta } = paginate(rows, request.query, 40);
  const source: CatalogSource = fromApi ? 'api' : live ? 'live' : 'local';

  return ok(items, { ...meta, source, ...(fromApi?.attribution ? { attribution: fromApi.attribution } : {}) });
});

/* Library */

define('GET', '/library', (request, db) => {
  const userId = requireUser(request);
  const kind = request.query.kind;
  const rows = db.entries
    .filter((record) => record.userId === userId)
    .map((record) => toEntry(db, record))
    .filter((record) => !kind || kind === 'all' || record.item.kind === kind)
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const { items, meta } = paginate(rows, request.query, 50);

  return ok(items, meta);
});

define('GET', '/library/:id', (request, db) => {
  const userId = requireUser(request);
  const record = db.entries.find((candidate) => candidate.id === request.params.id && candidate.userId === userId);

  if (!record) {
    throw notFound('That library entry');
  }

  return ok(toEntry(db, record));
});

define('POST', '/library', async (request, db) => {
  const userId = requireUser(request);
  const itemId = text(request.body, 'itemId', 40, true);

  if (!db.catalog.some((item) => item.id === itemId)) {
    throw notFound('That title');
  }

  if (db.entries.some((record) => record.userId === userId && record.itemId === itemId)) {
    throw new MockHttpError(409, 'ALREADY_IN_LIBRARY', 'That one is already in your library.');
  }

  const rating = Number(request.body.rating ?? 0);
  const record: EntryRecord = {
    id: makeId('entry'),
    userId,
    itemId,
    status: oneOf(request.body.status ?? 'finished', STATUSES, 'status'),
    rating: Number.isFinite(rating) ? Math.min(5, Math.max(0, Math.round(rating))) : 0,
    note: text(request.body, 'note', 280, false),
    isPublic: request.body.isPublic === undefined ? true : Boolean(request.body.isPublic),
    addedAt: new Date().toISOString(),
  };

  db.entries.push(record);

  await persistDb();

  return ok(toEntry(db, record), null, 201);
});

define('PATCH', '/library/:id', async (request, db) => {
  const userId = requireUser(request);
  const record = db.entries.find((candidate) => candidate.id === request.params.id && candidate.userId === userId);

  if (!record) {
    throw notFound('That library entry');
  }

  if (request.body.status !== undefined) {
    record.status = oneOf(request.body.status, STATUSES, 'status');
  }

  if (request.body.rating !== undefined) {
    record.rating = Math.min(5, Math.max(0, Math.round(Number(request.body.rating) || 0)));
  }

  if (request.body.note !== undefined) {
    record.note = text(request.body, 'note', 280, false);
  }

  if (request.body.isPublic !== undefined) {
    record.isPublic = Boolean(request.body.isPublic);
  }

  await persistDb();

  return ok(toEntry(db, record));
});

define('DELETE', '/library/:id', async (request, db) => {
  const userId = requireUser(request);
  const index = db.entries.findIndex((candidate) => candidate.id === request.params.id && candidate.userId === userId);

  if (index < 0) {
    throw notFound('That library entry');
  }

  db.entries.splice(index, 1);

  await persistDb();

  return ok({ id: request.params.id });
});

/* Playlists */

const findPlaylist = (db: DbState, id: string): PlaylistRecord => {
  const record = db.playlists.find((candidate) => candidate.id === id);

  if (!record) {
    throw notFound('That playlist');
  }

  return record;
};

const requireMember = (record: { memberIds: string[] }, userId: string): void => {
  if (!record.memberIds.includes(userId)) {
    throw forbidden('Join with an invite code first.');
  }
};

define('GET', '/playlists', (request, db) => {
  const userId = requireUser(request);
  const rows = db.playlists
    .filter((record) => record.memberIds.includes(userId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((record) => toPlaylist(db, record, userId));
  const { items, meta } = paginate(rows, request.query);

  return ok(items, meta);
});

define('GET', '/playlists/:id', (request, db) => {
  const record = findPlaylist(db, request.params.id);

  if (record.visibility === 'private' && (!request.userId || !record.memberIds.includes(request.userId))) {
    throw forbidden('This playlist is private. Ask for an invite code.');
  }

  return ok(toPlaylist(db, record, request.userId));
});

define('POST', '/playlists', async (request, db) => {
  const userId = requireUser(request);
  const title = text(request.body, 'title', 60, true);
  const groupId = typeof request.body.groupId === 'string' && request.body.groupId ? request.body.groupId : null;

  if (groupId) {
    const group = db.groups.find((candidate) => candidate.id === groupId);

    if (!group) {
      throw notFound('That group');
    }

    requireMember(group, userId);
  }

  const record: PlaylistRecord = {
    id: makeId('pl'),
    title,
    description: text(request.body, 'description', 160, false),
    visibility: oneOf(request.body.visibility ?? 'private', VISIBILITIES, 'visibility'),
    ownerId: userId,
    memberIds: [userId],
    itemIds: [],
    inviteCode: makeInviteCode(),
    palette: pickPalette(title),
    groupId,
    updatedAt: new Date().toISOString(),
  };

  db.playlists.push(record);

  await persistDb();

  return ok(toPlaylist(db, record, userId), null, 201);
});

define('PATCH', '/playlists/:id', async (request, db) => {
  const userId = requireUser(request);
  const record = findPlaylist(db, request.params.id);

  if (record.ownerId !== userId) {
    throw forbidden('Only the person who made this playlist can change it.');
  }

  if (request.body.title !== undefined) {
    record.title = text(request.body, 'title', 60, true);
  }

  if (request.body.description !== undefined) {
    record.description = text(request.body, 'description', 160, false);
  }

  if (request.body.visibility !== undefined) {
    record.visibility = oneOf(request.body.visibility, VISIBILITIES, 'visibility');
  }

  record.updatedAt = new Date().toISOString();

  await persistDb();

  return ok(toPlaylist(db, record, userId));
});

define('DELETE', '/playlists/:id', async (request, db) => {
  const userId = requireUser(request);
  const record = findPlaylist(db, request.params.id);

  requireMember(record, userId);

  if (record.ownerId === userId) {
    db.playlists = db.playlists.filter((candidate) => candidate.id !== record.id);
  } else {
    record.memberIds = record.memberIds.filter((id) => id !== userId);
  }

  await persistDb();

  return ok({ id: record.id });
});

define('POST', '/playlists/:id/items', async (request, db) => {
  const userId = requireUser(request);
  const record = findPlaylist(db, request.params.id);

  requireMember(record, userId);

  const itemIds = Array.isArray(request.body.itemIds) ? (request.body.itemIds as unknown[]).filter((id): id is string => typeof id === 'string') : [];

  if (itemIds.length === 0) {
    throw badRequest('Pick at least one title.');
  }

  itemIds.forEach((itemId) => {
    if (db.catalog.some((item) => item.id === itemId) && !record.itemIds.includes(itemId)) {
      record.itemIds.push(itemId);
    }
  });
  record.updatedAt = new Date().toISOString();

  await persistDb();

  return ok(toPlaylist(db, record, userId));
});

define('DELETE', '/playlists/:id/items/:itemId', async (request, db) => {
  const userId = requireUser(request);
  const record = findPlaylist(db, request.params.id);

  requireMember(record, userId);
  record.itemIds = record.itemIds.filter((id) => id !== request.params.itemId);
  record.updatedAt = new Date().toISOString();

  await persistDb();

  return ok(toPlaylist(db, record, userId));
});

define('POST', '/playlists/:id/invite', async (request, db) => {
  const userId = requireUser(request);
  const record = findPlaylist(db, request.params.id);

  if (record.ownerId !== userId) {
    throw forbidden('Only the person who made this playlist can reset its code.');
  }

  record.inviteCode = makeInviteCode();

  await persistDb();

  return ok(toPlaylist(db, record, userId));
});

/* Groups */

define('GET', '/groups', (request, db) => {
  const userId = requireUser(request);
  const rows = db.groups.filter((record) => record.memberIds.includes(userId)).map((record) => toGroup(db, record, userId));
  const { items, meta } = paginate(rows, request.query);

  return ok(items, meta);
});

define('GET', '/groups/:id', (request, db) => {
  const record = db.groups.find((candidate) => candidate.id === request.params.id);

  if (!record) {
    throw notFound('That group');
  }

  if (record.visibility === 'private' && (!request.userId || !record.memberIds.includes(request.userId))) {
    throw forbidden('This group is private. Ask for an invite code.');
  }

  return ok(toGroup(db, record, request.userId));
});

define('POST', '/groups', async (request, db) => {
  const userId = requireUser(request);
  const name = text(request.body, 'name', 60, true);
  const record = {
    id: makeId('grp'),
    name,
    description: text(request.body, 'description', 160, false),
    visibility: oneOf(request.body.visibility ?? 'private', VISIBILITIES, 'visibility'),
    ownerId: userId,
    memberIds: [userId],
    inviteCode: makeInviteCode(),
    palette: pickPalette(name),
    createdAt: new Date().toISOString(),
  };

  db.groups.push(record);

  await persistDb();

  return ok(toGroup(db, record, userId), null, 201);
});

define('DELETE', '/groups/:id', async (request, db) => {
  const userId = requireUser(request);
  const record = db.groups.find((candidate) => candidate.id === request.params.id);

  if (!record) {
    throw notFound('That group');
  }

  requireMember(record, userId);

  if (record.ownerId === userId) {
    db.groups = db.groups.filter((candidate) => candidate.id !== record.id);
    db.playlists.forEach((playlist) => {
      if (playlist.groupId === record.id) {
        playlist.groupId = null;
      }
    });
  } else {
    record.memberIds = record.memberIds.filter((id) => id !== userId);
  }

  await persistDb();

  return ok({ id: record.id });
});

/* Invites */

define('POST', '/invites/resolve', (request, db) => {
  const userId = requireUser(request);
  const code = normalizeCode(text(request.body, 'code', 40, true));
  const playlist = db.playlists.find((candidate) => candidate.inviteCode === code);

  if (playlist) {
    const target: JoinTarget = { type: 'playlist', id: playlist.id, name: playlist.title, alreadyMember: playlist.memberIds.includes(userId) };

    return ok(target);
  }

  const group = db.groups.find((candidate) => candidate.inviteCode === code);

  if (group) {
    const target: JoinTarget = { type: 'group', id: group.id, name: group.name, alreadyMember: group.memberIds.includes(userId) };

    return ok(target);
  }

  throw new MockHttpError(404, 'INVALID_CODE', 'That code does not match any playlist or group. Check it and try again.', {
    code: 'No playlist or group uses this code.',
  });
});

define('POST', '/invites/accept', async (request, db) => {
  const userId = requireUser(request);
  const code = normalizeCode(text(request.body, 'code', 40, true));
  const user = findUser(db, userId);
  const playlist = db.playlists.find((candidate) => candidate.inviteCode === code);
  const group = playlist ? undefined : db.groups.find((candidate) => candidate.inviteCode === code);
  const target = playlist ?? group;

  if (!target) {
    throw new MockHttpError(404, 'INVALID_CODE', 'That code does not match any playlist or group.');
  }

  if (!target.memberIds.includes(userId)) {
    target.memberIds.push(userId);

    const ownerName = findUser(db, target.ownerId).name.split(' ')[0];
    const name = playlist ? playlist.title : (group?.name ?? '');

    db.notifications.push({
      id: makeId('ntf'),
      userId,
      title: `You joined ${name}`,
      body: `${ownerName} and the others can now see your picks there.`,
      createdAt: new Date().toISOString(),
      read: false,
      link: playlist ? `/playlist/${playlist.id}` : `/group/${group?.id ?? ''}`,
    });
  }

  await persistDb();

  const joined: JoinTarget = {
    type: playlist ? 'playlist' : 'group',
    id: target.id,
    name: playlist ? playlist.title : (group?.name ?? ''),
    alreadyMember: false,
  };

  return ok({ ...joined, user: toPublicUser(user) });
});

/* People */

define('GET', '/users/:handle', (request, db) => {
  const user = db.users.find((candidate) => candidate.handle === request.params.handle.toLowerCase());

  if (!user) {
    throw notFound('That profile');
  }

  const isSelf = request.userId === user.id;
  const isPrivate = !user.isProfilePublic && !isSelf;
  const library = isPrivate
    ? []
    : db.entries
        .filter((record) => record.userId === user.id && (record.isPublic || isSelf))
        .map((record) => toEntry(db, record))
        .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const stats = { movie: 0, show: 0, album: 0, track: 0 };

  library.forEach((record) => {
    stats[record.item.kind] += 1;
  });

  const profile: PublicProfile = {
    user: toPublicUser(user),
    stats,
    library,
    playlists: isPrivate
      ? []
      : db.playlists.filter((record) => record.ownerId === user.id && record.visibility === 'public').map((record) => toPlaylist(db, record, request.userId)),
    isPrivate,
  };

  return ok(profile);
});

define('GET', '/people', (request, db) => {
  const userId = requireUser(request);
  const circle = new Set<string>();

  [...db.playlists, ...db.groups].forEach((record) => {
    if (record.memberIds.includes(userId)) {
      record.memberIds.forEach((id) => circle.add(id));
    }
  });
  circle.delete(userId);

  const rows = db.users.filter((user) => user.isProfilePublic && user.id !== userId).map(toPublicUser);

  rows.sort((a, b) => Number(circle.has(b.id)) - Number(circle.has(a.id)));

  return ok(rows);
});

/* Notifications */

define('GET', '/notifications', (request, db) => {
  const userId = requireUser(request);
  const rows = db.notifications
    .filter((record) => record.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(({ userId: _owner, ...rest }) => rest);

  return ok(rows);
});

define('POST', '/notifications/read', async (request, db) => {
  const userId = requireUser(request);

  db.notifications.forEach((record) => {
    if (record.userId === userId) {
      record.read = true;
    }
  });

  await persistDb();

  return ok({ read: true });
});


export const dispatch = async (request: Omit<MockRequest, 'params' | 'userId'> & { token: string | null }): Promise<MockResponse> => {
  const db = await getDb();
  const route = routes.find((candidate) => candidate.method === request.method && candidate.pattern.test(request.path));

  if (!route) {
    return { status: 404, data: null, meta: null, error: { code: 'ROUTE_NOT_FOUND', message: `No route for ${request.method} ${request.path}.` } };
  }

  const match = route.pattern.exec(request.path);
  const params: Record<string, string> = {};

  route.keys.forEach((key, index) => {
    params[key] = decodeURIComponent(match?.[index + 1] ?? '');
  });

  const userId = request.token ? (db.sessions[request.token] ?? null) : null;

  try {
    return await route.handler({ ...request, params, userId }, db);
  } catch (error) {
    if (error instanceof MockHttpError) {
      return { status: error.status, data: null, meta: null, error: { code: error.code, message: error.message, details: error.details } };
    }

    return { status: 500, data: null, meta: null, error: { code: 'INTERNAL', message: 'Something went wrong on our side.' } };
  }
};
