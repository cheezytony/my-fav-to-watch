import { normalize } from '../text.js';

/** "Wizkid feat. Tems": what comes after names the featured artists. */
const FEATURING = /\s+(?:feat\.?|ft\.?|featuring)\s+/i;

/** "Essence (feat. Tems)" or "Song [with A & B]": the featured artists a track's name carries. */
const TITLE_FEATURES = /[([]\s*(?:feat\.?|ft\.?|featuring|with)\s+([^)\]]+)[)\]]/gi;

/**
 * Between names in a list: commas, ampersands and a lowercase " x ". "And" is left alone, since it
 * is part of many band names.
 */
const NAME_LIST = /\s*,\s*|\s+&\s+|\s+x\s+/;

const splitNames = (text: string): string[] =>
  text
    .split(NAME_LIST)
    .map((name) => name.trim())
    .filter(Boolean);

/** Each name once, by its normalized spelling, in the order first seen. */
const unique = (names: string[], taken: Set<string> = new Set()): string[] =>
  names.filter((name) => {
    const key = normalize(name);

    if (!key || taken.has(key)) {
      return false;
    }

    taken.add(key);

    return true;
  });

/**
 * The artists an iTunes song names, which iTunes gives as one string and one id: the lead part of
 * its artist name as written ("Wizkid, Burna Boy"), the lead names split out of it, and the
 * featured names from after "feat." in the artist name or in the track's own name.
 */
export const itunesArtistNames = (
  artistName: string | undefined,
  trackName: string | undefined,
): { leadText: string; lead: string[]; featured: string[] } => {
  const [leadText = '', ...rest] = (artistName ?? '').trim().split(FEATURING);
  const fromTitle = [...(trackName ?? '').matchAll(TITLE_FEATURES)].map((match) => match[1] ?? '');
  const taken = new Set<string>();
  const lead = unique(splitNames(leadText), taken);
  const featured = unique([...rest, ...fromTitle].flatMap(splitNames), taken);

  return { leadText: leadText.trim(), lead, featured };
};
