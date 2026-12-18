import type { CatalogItem } from '../catalog-item.js';
import { formatTrackLength, plural, yearOf } from '../text.js';
import type { ItunesResult } from './itunes.types.js';

/** iTunes sends 100px art; the same address serves larger sizes. */
export const largerArtwork = (url: string | undefined): string | undefined =>
  url?.startsWith('https://') ? url.replace(/\/\d+x\d+bb\.(jpg|png)$/, '/600x600bb.$1') : undefined;

const genres = (result: ItunesResult): string[] => (result.primaryGenreName ? [result.primaryGenreName] : []);

/**
 * Albums from an iTunes search. iTunes gives the store's country, not where the music comes
 * from, so these items carry no country.
 */
export const mapItunesAlbums = (results: ItunesResult[]): CatalogItem[] =>
  results.flatMap((result) => {
    const year = yearOf(result.releaseDate);

    if (result.collectionType !== 'Album' || !result.collectionId || !result.collectionName || year === null) {
      return [];
    }

    return [
      {
        id: `ita_${result.collectionId}`,
        kind: 'album' as const,
        title: result.collectionName,
        creator: result.artistName ?? 'Unknown artist',
        year,
        genres: genres(result),
        detail: result.trackCount ? plural(result.trackCount, 'track') : '',
        imageUrl: largerArtwork(result.artworkUrl100),
        source: 'itunes' as const,
      },
    ];
  });

export const mapItunesTracks = (results: ItunesResult[]): CatalogItem[] =>
  results.flatMap((result) => {
    const year = yearOf(result.releaseDate);

    if (result.kind !== 'song' || !result.trackId || !result.trackName || year === null) {
      return [];
    }

    return [
      {
        id: `itt_${result.trackId}`,
        kind: 'track' as const,
        title: result.trackName,
        creator: result.artistName ?? 'Unknown artist',
        ...(result.collectionName ? { album: result.collectionName } : {}),
        year,
        genres: genres(result),
        detail: formatTrackLength(result.trackTimeMillis),
        imageUrl: largerArtwork(result.artworkUrl100),
        source: 'itunes' as const,
      },
    ];
  });
