import type { Credit } from '@/api/browse-api';
import type { MediaItem } from '@/types';

export type BrowseRoute =
  | { pathname: '/title/[id]'; params: { id: string; title?: string; creator?: string } }
  | { pathname: '/person/[id]'; params: { id: string } }
  | { pathname: '/artist/[id]'; params: { id: string; name: string } };

/**
 * Where a title opens. The title and artist go along, so the page can still be found when the
 * music source is down and the server hasn't seen the title.
 */
export const titleRoute = (item: Pick<MediaItem, 'id' | 'title' | 'creator'>): BrowseRoute => ({
  pathname: '/title/[id]',
  params: { id: item.id, title: item.title, ...(item.creator ? { creator: item.creator } : {}) },
});

/** Where a person or artist opens: TMDB people on a person page, MusicBrainz and iTunes artists on an artist page. */
export const creditRoute = (credit: Pick<Credit, 'id' | 'name'>): BrowseRoute =>
  credit.id.startsWith('tmp_')
    ? { pathname: '/person/[id]', params: { id: credit.id } }
    : { pathname: '/artist/[id]', params: { id: credit.id, name: credit.name } };
