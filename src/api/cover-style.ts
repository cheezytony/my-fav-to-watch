import type { MediaItem } from '@/types';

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

/** A stable small number from an id, so a title keeps its generated cover. */
const hash = (text: string): number => Array.from(text).reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);

/** The generated cover's colours and pattern, picked from the id so a title always looks the same. */
export const coverStyle = (id: string): Pick<MediaItem, 'palette' | 'motif'> => {
  const seed = hash(id);

  return { palette: COVER_PALETTES[seed % COVER_PALETTES.length], motif: seed % 6 };
};

export const stringList = (value: unknown): string[] | undefined =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0) : undefined;
