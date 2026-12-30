import { CATALOG_KINDS, type CatalogItem, type CatalogKind } from '../catalog/catalog-item.js';
import { coverStyle } from './cover-style.js';
import type { MediaItemEntity } from './media-item.entity.js';

/** The app's MediaItem: a catalog title with its generated cover colours. */
export type MediaItemView = Omit<CatalogItem, 'source'> & { palette: [string, string]; motif: number };

export const toMediaItemView = (row: MediaItemEntity): MediaItemView => ({
  id: row.id,
  kind: (CATALOG_KINDS as readonly string[]).includes(row.kind) ? (row.kind as CatalogKind) : 'movie',
  title: row.title,
  creator: row.creator,
  ...(row.cast?.length ? { cast: row.cast } : {}),
  ...(row.album ? { album: row.album } : {}),
  year: row.year,
  genres: row.genres,
  ...(row.country ? { country: row.country } : {}),
  ...(row.anime ? { anime: true } : {}),
  ...coverStyle(row.id),
  detail: row.detail,
  ...(row.imageUrl ? { imageUrl: row.imageUrl } : {}),
});

export const fromCatalogItem = (item: CatalogItem): Partial<MediaItemEntity> => ({
  id: item.id,
  kind: item.kind,
  title: item.title.slice(0, 200),
  creator: item.creator.slice(0, 200),
  cast: item.cast?.length ? item.cast.slice(0, 5) : null,
  album: item.album?.slice(0, 200) ?? null,
  year: item.year,
  genres: item.genres.slice(0, 5),
  country: item.country ?? null,
  // Written every time, so a title TMDB stops treating as anime loses the flag on its next search.
  anime: item.anime === true && (item.kind === 'movie' || item.kind === 'show'),
  detail: item.detail.slice(0, 40),
  imageUrl: item.imageUrl?.slice(0, 500) ?? null,
  source: item.source,
});
