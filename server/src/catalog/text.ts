/** Lower-cases, drops accents and punctuation, so "Amélie!" and "amelie" compare equal. */
export const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** "2023-07-12" → 2023; anything without a four-digit year → null. */
export const yearOf = (date: string | undefined | null): number | null => {
  const match = /^(\d{4})/.exec(date ?? '');

  return match ? Number(match[1]) : null;
};

/** 131 → "2h 11m", 45 → "45m", 0 or missing → "". */
export const formatRuntime = (minutes: number | undefined | null): string => {
  if (!minutes || minutes <= 0) {
    return '';
  }

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return hours ? `${hours}h ${rest}m` : `${rest}m`;
};

/** 248_000 ms → "4:08". */
export const formatTrackLength = (ms: number | undefined | null): string => {
  if (!ms || ms <= 0) {
    return '';
  }

  const total = Math.round(ms / 1000);

  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

export const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** "hip hop" → "Hip Hop", for tags that come in lower case. */
export const titleCase = (text: string): string => text.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());

/** Same words, or one inside the other: "Essence" matches "Essence (feat. Tems)", "Wizkid" matches "WizKid". */
export const closeMatch = (a: string, b: string): boolean => {
  const [x, y] = [normalize(a), normalize(b)];

  return Boolean(x && y) && (x === y || x.includes(y) || y.includes(x));
};

/** "Essence (feat. Tems)" → "Essence": the title without featured artists, as people search for it. */
export const withoutFeatures = (title: string): string =>
  title.replace(/\s*[([](feat|ft|with)\.?\s[^)\]]*[)\]]/gi, '').trim() || title;
