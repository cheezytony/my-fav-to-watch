import type { Credit } from '@/api/browse-api';
import type { MediaKind } from '@/types';

export type CreditGroup = { title: string; credits: Credit[] };

const GROUP_TITLES: Record<Credit['role'], string> = {
  director: 'Directed by',
  creator: 'Created by',
  cast: 'Cast',
  artist: 'Artists',
};

const GROUP_ORDER: Credit['role'][] = ['director', 'creator', 'artist', 'cast'];

/** The people on a title, grouped by role in the order a credit roll reads. Empty groups are left out. */
export const groupCredits = (credits: Credit[]): CreditGroup[] =>
  GROUP_ORDER.map((role) => ({
    title: role === 'artist' && credits.filter((credit) => credit.role === 'artist').length === 1 ? 'Artist' : GROUP_TITLES[role],
    credits: credits.filter((credit) => credit.role === role),
  })).filter((group) => group.credits.length > 0);

/** The line under a person's name on a title: who they played, or their job. */
export const creditCaption = (credit: Credit): string => {
  if (credit.role === 'cast') {
    return credit.character ? `as ${credit.character}` : 'Cast';
  }

  return { director: 'Director', creator: 'Creator', artist: 'Artist' }[credit.role];
};

/** "People" for a film or show, "Artists" for music, for headings that cover every credit. */
export const peopleHeading = (kind: MediaKind): string => (kind === 'album' || kind === 'track' ? 'Artists' : 'Cast & crew');

/** "AB" from "Ada Bello", for an avatar with no photo. */
export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

/** One piece of an artist line: plain text, or an artist's name that opens their page. */
export type BylinePart = { text: string; credit?: Credit };

/**
 * "Wizkid feat. Tems" as pieces, with each credited artist's name on its own so it can open their
 * page. Names are found in the line as written, longest first so "Burna Boy" wins over "Burna".
 * Artists the line doesn't name (a feature only the track's name carries) follow after " feat. ".
 */
export const bylineParts = (line: string, credits: Credit[]): BylinePart[] => {
  const artists = credits.filter((credit) => credit.role === 'artist' && credit.name.trim());
  const lower = line.toLowerCase();
  const found: { start: number; end: number; credit: Credit }[] = [];

  for (const credit of [...artists].sort((a, b) => b.name.length - a.name.length)) {
    const name = credit.name.trim().toLowerCase();
    let start = lower.indexOf(name);

    while (start !== -1 && found.some((hit) => start < hit.end && start + name.length > hit.start)) {
      start = lower.indexOf(name, start + 1);
    }

    if (start !== -1) {
      found.push({ start, end: start + name.length, credit });
    }
  }

  found.sort((a, b) => a.start - b.start);

  const parts: BylinePart[] = [];
  let at = 0;

  for (const hit of found) {
    if (hit.start > at) {
      parts.push({ text: line.slice(at, hit.start) });
    }

    parts.push({ text: line.slice(hit.start, hit.end), credit: hit.credit });
    at = hit.end;
  }

  if (at < line.length) {
    parts.push({ text: line.slice(at) });
  }

  const missing = artists.filter((credit) => !found.some((hit) => hit.credit.id === credit.id));

  const featuring = /\b(feat|ft|featuring)\b/i.test(line);

  missing.forEach((credit, index) => {
    const last = index === missing.length - 1;
    const joiner = index === 0 && !featuring ? (line ? ' feat. ' : '') : last ? ' & ' : ', ';

    parts.push({ text: joiner }, { text: credit.name, credit });
  });

  return parts.filter((part) => part.text);
};
