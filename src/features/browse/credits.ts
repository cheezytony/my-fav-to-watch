import type { Credit, PersonCredit } from '@/api/browse-api';
import type { MediaKind } from '@/types';

export type CreditOrder = 'popular' | 'newest';

/** Most popular first as the service sends them, or newest first with popularity breaking ties. */
export const sortPersonCredits = (credits: PersonCredit[], order: CreditOrder): PersonCredit[] =>
  order === 'popular'
    ? [...credits].sort((a, b) => b.popularity - a.popularity || b.item.year - a.item.year)
    : [...credits].sort((a, b) => b.item.year - a.item.year || b.popularity - a.popularity);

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
