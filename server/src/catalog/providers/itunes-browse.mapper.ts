import type { CatalogItem } from '../catalog-item.js';
import type { ArtistPage, CatalogCredit, TitleDetails } from '../browse/browse.types.js';
import { mapItunesAlbums, mapItunesTracks } from './itunes.mapper.js';
import type { ItunesResult } from './itunes.types.js';

/** iTunes names a single "Title - Single" and an EP "Title - EP". */
const RELEASE_SUFFIX = /\s+-\s+(Single|EP)$/i;

/** A release with no suffix and this many tracks or fewer is a single, whatever iTunes calls it. */
const MAX_SINGLE_TRACKS = 3;

const artistCredit = (result: ItunesResult | undefined): CatalogCredit[] =>
  result?.artistId && result.artistName?.trim()
    ? [{ id: `itr_${result.artistId}`, name: result.artistName.trim(), role: 'artist' }]
    : [];

const inOrder = (a: ItunesResult, b: ItunesResult): number =>
  (a.discNumber ?? 1) - (b.discNumber ?? 1) || (a.trackNumber ?? 0) - (b.trackNumber ?? 0);

/** An album from a lookup with entity=song: the album first, then its songs. */
export const mapItunesAlbumDetails = (results: ItunesResult[]): TitleDetails | null => {
  const collection = results.find((result) => result.wrapperType === 'collection');
  const [item] = mapItunesAlbums(collection ? [collection] : []);

  if (!item) {
    return null;
  }

  const songs = results
    .filter((result) => result.kind === 'song' && result.collectionId === collection?.collectionId)
    .sort(inOrder);

  return { item, people: artistCredit(collection), tracks: mapItunesTracks(songs) };
};

/** A song from a lookup by its id, with its artist and album. */
export const mapItunesTrackDetails = (results: ItunesResult[]): TitleDetails | null => {
  const song = results.find((result) => result.kind === 'song');
  const [item] = mapItunesTracks(song ? [song] : []);

  if (!item || !song) {
    return null;
  }

  return {
    item,
    people: artistCredit(song),
    ...(song.collectionId && song.collectionName
      ? { album: { id: `ita_${song.collectionId}`, title: song.collectionName } }
      : {}),
  };
};

const newestFirst = (items: CatalogItem[]): CatalogItem[] =>
  [...items].sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));

/** An artist from a lookup with entity=album: the artist first, then their albums, EPs and singles. */
export const mapItunesArtistPage = (results: ItunesResult[]): ArtistPage | null => {
  const artist = results.find((result) => result.wrapperType === 'artist');
  const name = artist?.artistName?.trim();

  if (!artist?.artistId || !name) {
    return null;
  }

  const albums: CatalogItem[] = [];
  const eps: CatalogItem[] = [];
  const singles: CatalogItem[] = [];
  const seen = new Set<string>();

  const collections = results.filter((result) => result.wrapperType === 'collection');
  const trackCounts = new Map(collections.map((result) => [`ita_${result.collectionId}`, result.trackCount ?? 0]));

  for (const item of mapItunesAlbums(collections)) {
    const tracks = trackCounts.get(item.id) ?? 0;
    const type =
      RELEASE_SUFFIX.exec(item.title)?.[1]?.toLowerCase() ??
      (tracks > 0 && tracks <= MAX_SINGLE_TRACKS ? 'single' : undefined);
    const title = item.title.replace(RELEASE_SUFFIX, '');
    // iTunes lists clean and explicit versions apart; one of each name is enough.
    const key = `${type ?? 'album'}|${title.toLowerCase()}`;

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    (type === 'single' ? singles : type === 'ep' ? eps : albums).push({ ...item, title });
  }

  return {
    artist: { id: `itr_${artist.artistId}`, name, genres: artist.primaryGenreName ? [artist.primaryGenreName] : [] },
    albums: newestFirst(albums),
    eps: newestFirst(eps),
    singles: newestFirst(singles),
  };
};
