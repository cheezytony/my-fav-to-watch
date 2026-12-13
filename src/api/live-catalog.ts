import { type CatalogFilters, COUNTRY_PATTERN, matchesFilters } from '@/api/catalog-filters';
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
  /** At most this many index keys are tried per search when the first finds nothing. */
  maxAnchors: 3,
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

/** The generated cover's colours and pattern, picked from the id so a title always looks the same. */
export const coverStyle = (id: string): Pick<MediaItem, 'palette' | 'motif'> => {
  const seed = hash(id);

  return { palette: COVER_PALETTES[seed % COVER_PALETTES.length], motif: seed % 6 };
};

export const stringList = (value: unknown): string[] | undefined =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0) : undefined;

/** Turns a stored document into a catalog item, or null when it is malformed. Stored data is untrusted. */
export const toMediaItem = (docId: string, data: Record<string, unknown> | undefined): MediaItem | null => {
  if (!data) {
    return null;
  }

  const { kind, title, creator, year, detail, album, country } = data;

  if (!KINDS.includes(kind as MediaKind) || typeof title !== 'string' || !title || typeof creator !== 'string' || typeof year !== 'number') {
    return null;
  }

  const id = `${LIVE_CATALOG.idPrefix}${docId}`;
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
    ...(typeof country === 'string' && COUNTRY_PATTERN.test(country) ? { country } : {}),
    ...coverStyle(id),
    detail: typeof detail === 'string' ? detail : '',
  };
};

/** The words a title can be found by: its title, creator, album, cast and genres, normalized. */
export const searchableText = (item: MediaItem): string =>
  normalize([item.title, item.creator, item.album ?? '', ...(item.cast ?? []), ...item.genres].join(' '));

/** Edit distance allowing one swap of neighbouring letters, so "imposible" and "impossbile" are one edit away. */
const editDistance = (a: string, b: string): number => {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);

      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }

  return rows[a.length][b.length];
};

/** Typos forgiven per word: none under 4 letters, one from 4, two from 8. */
const allowedTypos = (word: string): number => (word.length >= 8 ? 2 : word.length >= 4 ? 1 : 0);

/**
 * Whether a typed word matches the text: anywhere as typed, or close to the start of one of its
 * words, so a half-typed or misspelled word ("imposible", "missi") still finds the title.
 */
const wordMatches = (word: string, text: string, textWords: string[]): 'exact' | 'close' | null => {
  if (text.includes(word)) {
    return 'exact';
  }

  const typos = allowedTypos(word);

  if (typos === 0) {
    return null;
  }

  const close = textWords.some((candidate) =>
    [word.length - 1, word.length, word.length + 1].some(
      (length) => length >= word.length - typos && candidate.length >= length && editDistance(word, candidate.slice(0, length)) <= typos,
    ),
  );

  return close ? 'close' : null;
};

/** How many typed words match exactly, or null when any typed word matches nothing at all. */
export const matchScore = (words: string[], text: string): number | null => {
  const textWords = text.split(' ');
  let exact = 0;

  for (const word of words) {
    const match = wordMatches(word, text, textWords);

    if (!match) {
      return null;
    }
    exact += match === 'exact' ? 1 : 0;
  }

  return exact;
};

/** The index keys worth trying for a query, longest word first, so one misspelled start does not hide a title. */
const anchorKeys = (words: string[]): string[] =>
  Array.from(
    new Set(
      [...words]
        .filter((word) => word.length >= LIVE_CATALOG.keyLength)
        .sort((a, b) => b.length - a.length)
        .map((word) => word.slice(0, LIVE_CATALOG.keyLength)),
    ),
  ).slice(0, LIVE_CATALOG.maxAnchors);

/**
 * Finds titles in the live catalog. The longest typed word picks the index key, so the store
 * only reads documents that could match; every typed word must then match the title, creator,
 * credits or genres, allowing small typos. When nothing matches, the next longest word's key is
 * tried, in case the first word was misspelled near its start. An exact title comes first, then
 * titles that start with the query, then titles matching more words exactly, then newer ones.
 * Year, genre and country filters apply to what the store returns; an empty query with filters
 * browses everything that passes them.
 */
export const searchLiveCatalog = async (
  db: LiveDb,
  query: string,
  kind: CatalogKindFilter,
  filters: CatalogFilters = {},
): Promise<MediaItem[]> => {
  const words = normalize(query).split(' ').filter(Boolean);
  const phrase = words.join(' ');
  const keys = anchorKeys(words);

  for (const key of keys.length ? keys : [null]) {
    let request = db.collection(LIVE_CATALOG.collection);

    if (kind !== 'all') {
      request = request.where('kind', '==', kind);
    }

    if (key) {
      request = request.where('keys', 'array-contains', key);
    }

    const snapshot = await request.limit(LIVE_CATALOG.scanLimit).get();
    const found = snapshot.docs
      .map((doc) => toMediaItem(doc.id, doc.data()))
      .filter((item): item is MediaItem => item !== null && matchesFilters(item, filters))
      .map((item) => ({ item, score: matchScore(words, searchableText(item)) }))
      .filter((entry): entry is { item: MediaItem; score: number } => entry.score !== null)
      .sort(
        (a, b) =>
          Number(normalize(b.item.title) === phrase) - Number(normalize(a.item.title) === phrase) ||
          Number(normalize(b.item.title).startsWith(phrase)) - Number(normalize(a.item.title).startsWith(phrase)) ||
          b.score - a.score ||
          b.item.year - a.item.year,
      )
      .map(({ item }) => item);

    if (found.length) {
      return found.slice(0, LIVE_CATALOG.resultLimit);
    }
  }

  return [];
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
