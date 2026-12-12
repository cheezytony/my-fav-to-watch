import type { MediaItem, MediaKind } from '@/types';

/**
 * The live catalog: one document per title in the hosted page's shared database, so the
 * catalog can grow without a new build. The page host exposes it as `claude.use('db')`.
 * Anywhere else (native builds, tests, a plain web server) there is no host and search
 * falls back to the built-in catalog.
 */

type Snapshot = { id: string; data(): Record<string, unknown> | undefined };

type LiveQuery = {
  where(field: string, op: string, value: unknown): LiveQuery;
  limit(count: number): LiveQuery;
  get(): Promise<{ docs: Snapshot[] }>;
};

export type LiveDb = { collection(path: string): LiveQuery };

type ClaudeHost = { use(name: string): Promise<unknown> };

export type CatalogKindFilter = MediaKind | 'all';

export const LIVE_CATALOG = {
  collection: 'catalog',
  idPrefix: 'live_',
  /** How long to wait for the host to hand over the database before giving up for this visit. */
  connectMs: 8000,
  /** How many matching documents one search reads before filtering on every typed word. */
  scanLimit: 300,
  resultLimit: 60,
  /** Length of the word prefix each document is indexed under. */
  keyLength: 3,
} as const;

const KINDS: readonly MediaKind[] = ['movie', 'show', 'album', 'track'];

const COVER_PALETTES: [string, string][] = [
  ['#FF4D2E', '#FFC21A'],
  ['#FF8FAB', '#7FD1C7'],
  ['#18A957', '#FFC21A'],
  ['#FF7A1A', '#8E44FF'],
  ['#B49BFF', '#7FC8FF'],
  ['#2D6CDF', '#FFE3C7'],
  ['#E5372B', '#2E6B5E'],
  ['#5B4BFF', '#FF8FAB'],
];

/** Lower-cases, drops accents and punctuation, and collapses spaces, so "Amélie" matches "amelie". */
export const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** The index keys a document is stored with: the first letters of every word in its title and credits. */
export const searchKeys = (parts: string[]): string[] =>
  Array.from(new Set(normalize(parts.join(' ')).split(' ').filter(Boolean).map((word) => word.slice(0, LIVE_CATALOG.keyLength))));

const hash = (text: string): number => Array.from(text).reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);

const stringList = (value: unknown): string[] | undefined =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0) : undefined;

/** Turns a stored document into a catalog item, or null when it is malformed. Stored data is untrusted. */
export const toMediaItem = (docId: string, data: Record<string, unknown> | undefined): MediaItem | null => {
  if (!data) {
    return null;
  }

  const { kind, title, creator, year, detail, album } = data;

  if (!KINDS.includes(kind as MediaKind) || typeof title !== 'string' || !title || typeof creator !== 'string' || typeof year !== 'number') {
    return null;
  }

  const id = `${LIVE_CATALOG.idPrefix}${docId}`;
  const seed = hash(id);
  const cast = stringList(data.cast);

  return {
    id,
    kind: kind as MediaKind,
    title,
    creator,
    ...(cast?.length ? { cast } : {}),
    ...(typeof album === 'string' && album ? { album } : {}),
    year,
    genres: stringList(data.genres) ?? [],
    palette: COVER_PALETTES[seed % COVER_PALETTES.length],
    motif: seed % 6,
    detail: typeof detail === 'string' ? detail : '',
  };
};

const haystack = (item: MediaItem): string => normalize([item.title, item.creator, item.album ?? '', ...(item.cast ?? []), ...item.genres].join(' '));

/**
 * Finds titles in the live catalog. The longest typed word picks the index key, so the store
 * only reads documents that could match; every typed word must then appear somewhere in the
 * title, creator, credits or genres. Titles that start with the query come first.
 */
export const searchLiveCatalog = async (db: LiveDb, query: string, kind: CatalogKindFilter): Promise<MediaItem[]> => {
  const words = normalize(query).split(' ').filter(Boolean);
  const anchor = words.reduce((longest, word) => (word.length > longest.length ? word : longest), '');
  let request = db.collection(LIVE_CATALOG.collection);

  if (kind !== 'all') {
    request = request.where('kind', '==', kind);
  }

  if (anchor.length >= LIVE_CATALOG.keyLength) {
    request = request.where('keys', 'array-contains', anchor.slice(0, LIVE_CATALOG.keyLength));
  }

  const snapshot = await request.limit(LIVE_CATALOG.scanLimit).get();
  const phrase = words.join(' ');

  return snapshot.docs
    .map((doc) => toMediaItem(doc.id, doc.data()))
    .filter((item): item is MediaItem => item !== null && words.every((word) => haystack(item).includes(word)))
    .sort((a, b) => Number(normalize(b.title).startsWith(phrase)) - Number(normalize(a.title).startsWith(phrase)) || b.year - a.year)
    .slice(0, LIVE_CATALOG.resultLimit);
};

let connection: Promise<LiveDb | null> | null = null;

/**
 * Asks the page host for the live database once per visit. Resolves null when there is no
 * host, the host declines, or it does not answer in time.
 */
export const connectLiveCatalog = (host: ClaudeHost | undefined = (globalThis as { claude?: ClaudeHost }).claude): Promise<LiveDb | null> => {
  if (connection) {
    return connection;
  }

  if (typeof host?.use !== 'function') {
    return Promise.resolve(null);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), LIVE_CATALOG.connectMs);
  });
  const request = host.use('db').then(
    (db) => (db && typeof (db as LiveDb).collection === 'function' ? (db as LiveDb) : null),
    () => null,
  );

  connection = Promise.race([request, timeout]).finally(() => clearTimeout(timer));

  return connection;
};

export const resetLiveCatalogForTests = (): void => {
  connection = null;
};
