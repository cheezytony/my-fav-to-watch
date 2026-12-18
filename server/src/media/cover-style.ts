/**
 * The generated cover's colours and pattern, picked from the id so a title always looks the same.
 * Mirrors coverStyle in the app (src/api/live-catalog.ts); keep the two in step.
 */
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

const hash = (text: string): number =>
  Array.from(text).reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);

export const coverStyle = (id: string): { palette: [string, string]; motif: number } => {
  const seed = hash(id);

  return { palette: COVER_PALETTES[seed % COVER_PALETTES.length], motif: seed % 6 };
};

/** Colours for a new playlist, group or avatar, picked from its name or handle. */
const PALETTES: [string, string][] = [
  ['#FF4D2E', '#FFC21A'],
  ['#FF8FAB', '#B49BFF'],
  ['#18A957', '#FFC21A'],
  ['#FF7A1A', '#FF8FAB'],
  ['#B49BFF', '#7FC8FF'],
  ['#FFC21A', '#FF4D2E'],
];

export const pickPalette = (seed: string): [string, string] => {
  const sum = seed.split('').reduce((total, char) => total + char.charCodeAt(0), 0);

  return PALETTES[sum % PALETTES.length];
};
