import type { MediaItem } from '@/types';
import { categoriesOf, inCategory } from '@/features/media/categories';
import { badgeMeta, itemByline } from '../kind-meta';

const base: MediaItem = {
  id: 'item_x',
  kind: 'movie',
  title: 'Arrival',
  creator: 'Denis Villeneuve',
  year: 2016,
  genres: ['Sci-fi'],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '1h 56m',
};

describe('itemByline', () => {
  it('shows the first two lead actors for a movie', () => {
    expect(itemByline({ ...base, cast: ['Amy Adams', 'Jeremy Renner', 'Forest Whitaker'] })).toBe('Amy Adams, Jeremy Renner');
  });

  it('shows the artist and album for a track', () => {
    expect(itemByline({ ...base, kind: 'track', title: 'Dreams', creator: 'Fleetwood Mac', album: 'Rumours' })).toBe('Fleetwood Mac · Rumours');
  });

  it('falls back to the creator when credits are missing', () => {
    expect(itemByline(base)).toBe('Denis Villeneuve');
    expect(itemByline({ ...base, kind: 'show', creator: 'FX', cast: ['Jeremy Allen White'] })).toBe('FX');
  });
});

describe('anime', () => {
  it('badges anime as Anime and everything else by its kind', () => {
    expect(badgeMeta({ kind: 'show', anime: true }).label).toBe('Anime');
    expect(badgeMeta({ kind: 'movie' }).label).toBe('Movie');
  });

  it('puts an anime title in its kind and in anime', () => {
    expect(categoriesOf({ ...base, anime: true })).toEqual(['movie', 'anime']);
    expect(categoriesOf(base)).toEqual(['movie']);
    expect(inCategory({ ...base, anime: true }, 'anime')).toBe(true);
    expect(inCategory(base, 'anime')).toBe(false);
  });
});
