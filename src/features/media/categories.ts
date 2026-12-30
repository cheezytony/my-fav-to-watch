import type { MediaCategory, MediaItem } from '@/types';

/** Whether a title belongs to a category. Anime films and shows belong to their kind and to anime. */
export const inCategory = (item: Pick<MediaItem, 'kind' | 'anime'>, category: MediaCategory): boolean =>
  category === 'anime' ? item.anime === true : item.kind === category;

/** The categories a title counts in: its kind, and anime as well when it is anime. */
export const categoriesOf = (item: Pick<MediaItem, 'kind' | 'anime'>): MediaCategory[] => (item.anime ? [item.kind, 'anime'] : [item.kind]);
