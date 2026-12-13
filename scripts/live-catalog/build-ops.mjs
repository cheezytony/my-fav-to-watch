// Builds database writes for the live catalog from rows.mjs, 50 per batch, for the
// artifact database tool. Usage: node scripts/live-catalog/build-ops.mjs <out-dir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { artistCountry, DEFAULT_SCREEN_COUNTRY, MOVIE_COUNTRIES, SHOW_COUNTRIES } from './countries.mjs';
import { ALBUMS, MOVIES, SHOWS, TRACKS } from './rows.mjs';

const BATCH_SIZE = 50;
const MAX_ID_LENGTH = 34; // the app prefixes "live_" and item ids are capped at 40
const KEY_LENGTH = 3; // must match LIVE_CATALOG.keyLength in src/api/live-catalog.ts

// Same rules as normalize() in src/api/live-catalog.ts.
const normalize = (text) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const searchKeys = (parts) => [
  ...new Set(normalize(parts.join(' ')).split(' ').filter(Boolean).map((word) => word.slice(0, KEY_LENGTH))),
];

const docId = (kind, title, year) => {
  const tail = `-${year}`;
  const slug = `${kind}-${normalize(title).replace(/ /g, '-')}`.slice(0, MAX_ID_LENGTH - tail.length).replace(/-+$/, '');

  return `${slug}${tail}`;
};

const docs = [
  ...MOVIES.map(([title, creator, year, genres, detail, cast]) => ({
    kind: 'movie',
    title,
    creator,
    year,
    genres,
    detail,
    cast,
    country: MOVIE_COUNTRIES[title] ?? DEFAULT_SCREEN_COUNTRY,
  })),
  ...SHOWS.map(([title, creator, year, genres, detail]) => ({
    kind: 'show',
    title,
    creator,
    year,
    genres,
    detail,
    country: SHOW_COUNTRIES[title] ?? DEFAULT_SCREEN_COUNTRY,
  })),
  ...ALBUMS.map(([title, creator, year, genres, detail]) => ({ kind: 'album', title, creator, year, genres, detail, country: artistCountry(creator) })),
  ...TRACKS.map(([title, creator, album, year, genres, detail]) => ({
    kind: 'track',
    title,
    creator,
    album,
    year,
    genres,
    detail,
    country: artistCountry(creator),
  })),
].map(({ cast, album, ...doc }) => ({
  ...doc,
  ...(cast?.length ? { cast } : {}),
  ...(album ? { album } : {}),
  keys: searchKeys([doc.title, doc.creator, album ?? '', ...(cast ?? []), ...doc.genres]),
}));

const ids = new Set();
const ops = docs.map((doc) => {
  const id = docId(doc.kind, doc.title, doc.year);

  if (ids.has(id)) {
    throw new Error(`Duplicate id ${id}`);
  }
  if (!doc.title || !doc.creator || !Number.isInteger(doc.year) || !Array.isArray(doc.genres)) {
    throw new Error(`Bad row ${JSON.stringify(doc)}`);
  }
  ids.add(id);

  return { op: 'set', path: `catalog/${id}`, data: doc };
});

const outDir = process.argv[2] ?? 'live-catalog-ops';
mkdirSync(outDir, { recursive: true });

for (let start = 0; start < ops.length; start += BATCH_SIZE) {
  writeFileSync(join(outDir, `batch-${start / BATCH_SIZE + 1}.json`), JSON.stringify(ops.slice(start, start + BATCH_SIZE)));
}

const counts = docs.reduce((total, doc) => ({ ...total, [doc.kind]: (total[doc.kind] ?? 0) + 1 }), {});
console.log(JSON.stringify({ total: ops.length, batches: Math.ceil(ops.length / BATCH_SIZE), counts, longestId: Math.max(...[...ids].map((id) => id.length)) }));
