import type { CatalogItem } from '../catalog-item.js';
import type { CatalogCredit, PersonCredit, PersonPage } from '../browse/browse.types.js';
import { countryCode } from '../catalog-filters.js';
import { yearOf } from '../text.js';
import { ANIMATION_GENRE_ID, isAdultTitle, looksLikeAnime, poster } from './tmdb.mapper.js';
import type { TmdbMovieDetails, TmdbPerson, TmdbPersonCredit, TmdbShowDetails } from './tmdb.types.js';

/** Cast shown on a title's page, billed first. */
export const MAX_TITLE_CAST = 12;

/** The most credits a person's page lists in each half, most popular first. */
export const MAX_PERSON_CREDITS = 150;

/**
 * Talk, news and reality shows: a person "appears" in hundreds of these as themselves, which buries
 * their real work, so their pages leave them out.
 */
const APPEARANCE_GENRES = new Set([10763, 10764, 10767]);

/** A character that says the person appears as themselves: award shows, documentaries, "Self - Guest". */
const AS_THEMSELVES = /^(self|himself|herself|themselves|themself)\b/i;

/** Crew jobs that say someone was thanked, not that they worked on it. */
const THANKS = /thanks/i;

/**
 * TMDB's genre ids for films and shows, by name. Credits carry only the ids. A show's joined genres,
 * such as "Action & Adventure", are split so films and shows share one set of names to filter by.
 */
const TMDB_GENRES: Record<number, string[]> = {
  28: ['Action'],
  12: ['Adventure'],
  16: ['Animation'],
  35: ['Comedy'],
  80: ['Crime'],
  99: ['Documentary'],
  18: ['Drama'],
  10751: ['Family'],
  14: ['Fantasy'],
  36: ['History'],
  27: ['Horror'],
  10402: ['Music'],
  9648: ['Mystery'],
  10749: ['Romance'],
  878: ['Science Fiction'],
  10770: ['TV Movie'],
  53: ['Thriller'],
  10752: ['War'],
  37: ['Western'],
  10759: ['Action', 'Adventure'],
  10762: ['Kids'],
  10765: ['Science Fiction', 'Fantasy'],
  10766: ['Soap'],
  10768: ['War', 'Politics'],
};

/** Genre names from a credit's genre ids, in TMDB's order, each once. Unknown ids are left out. */
export const tmdbGenreNames = (ids: number[] | undefined): string[] => [
  ...new Set((ids ?? []).flatMap((id) => TMDB_GENRES[id] ?? [])),
];

const personId = (id: number | undefined): string | null => (typeof id === 'number' && id > 0 ? `tmp_${id}` : null);

const trimmed = (text: string | undefined | null): string => text?.trim() ?? '';

/** The people behind a film: its directors, then the cast in billing order. */
export const movieCredits = (movie: TmdbMovieDetails): CatalogCredit[] => {
  const directors = (movie.credits?.crew ?? []).filter((member) => member.job === 'Director');

  return uniqueCredits([
    ...directors.map((member) => credit(member.id, member.name, 'director')),
    ...castCredits(movie.credits?.cast),
  ]);
};

/** The people behind a show: who created it, then the cast in billing order. */
export const showCredits = (show: TmdbShowDetails): CatalogCredit[] =>
  uniqueCredits([
    ...(show.created_by ?? []).map((member) => credit(member.id, member.name, 'creator')),
    ...castCredits(show.credits?.cast),
  ]);

const castCredits = (
  cast: { id?: number; name?: string; order?: number; character?: string }[] | undefined,
): (CatalogCredit | null)[] =>
  [...(cast ?? [])]
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, MAX_TITLE_CAST)
    .map((member) => credit(member.id, member.name, 'cast', member.character));

const credit = (
  id: number | undefined,
  name: string | undefined,
  role: CatalogCredit['role'],
  character?: string,
): CatalogCredit | null => {
  const key = personId(id);
  const clean = trimmed(name);
  const part = trimmed(character);

  return key && clean ? { id: key, name: clean, role, ...(part ? { character: part.slice(0, 120) } : {}) } : null;
};

/** One entry per person and role, in the order given. */
const uniqueCredits = (credits: (CatalogCredit | null)[]): CatalogCredit[] => {
  const seen = new Set<string>();

  return credits.filter((entry): entry is CatalogCredit => {
    if (!entry || seen.has(`${entry.id}|${entry.role}`)) {
      return false;
    }

    seen.add(`${entry.id}|${entry.role}`);

    return true;
  });
};

/** A short title from a credit: enough to show, filter and open, without the details call each one would need. */
const creditItem = (entry: TmdbPersonCredit, imageBase: string): CatalogItem | null => {
  const isShow = entry.media_type === 'tv';
  const title = trimmed(isShow ? entry.name : entry.title);
  const year = yearOf(isShow ? entry.first_air_date : entry.release_date);

  if (!entry.id || (entry.media_type !== 'movie' && !isShow) || !title || !year) {
    return null;
  }

  const country = countryCode(entry.origin_country?.[0]);
  const anime = looksLikeAnime(
    (entry.genre_ids ?? []).includes(ANIMATION_GENRE_ID),
    entry.original_language,
    (entry.origin_country ?? []).flatMap((code) => countryCode(code) ?? []),
  );

  return {
    id: `${isShow ? 'tmt' : 'tmm'}_${entry.id}`,
    kind: isShow ? 'show' : 'movie',
    title,
    creator: '',
    year,
    genres: tmdbGenreNames(entry.genre_ids),
    ...(country ? { country } : {}),
    ...(anime ? { anime: true } : {}),
    detail: '',
    ...poster(imageBase, entry.poster_path),
    source: 'tmdb',
  };
};

/** Credits with no X-rated titles and no talk, news or reality appearances. */
const keepCredit = (entry: TmdbPersonCredit): boolean =>
  !isAdultTitle(entry) && !(entry.genre_ids ?? []).some((genre) => APPEARANCE_GENRES.has(genre));

/**
 * One line per title, with every role the person had on it: "as Dom Cobb", or "Director, Writer".
 * Most popular first.
 */
const groupCredits = (
  entries: TmdbPersonCredit[],
  imageBase: string,
  roleOf: (entry: TmdbPersonCredit) => string,
): PersonCredit[] => {
  const byId = new Map<string, { item: CatalogItem; roles: string[]; popularity: number }>();

  for (const entry of entries.filter(keepCredit)) {
    const item = creditItem(entry, imageBase);
    const role = roleOf(entry);

    if (!item) {
      continue;
    }

    const known = byId.get(item.id);

    if (known) {
      if (role && !known.roles.includes(role)) {
        known.roles.push(role);
      }

      continue;
    }

    byId.set(item.id, { item, roles: role ? [role] : [], popularity: entry.popularity ?? 0 });
  }

  return [...byId.values()]
    .sort((a, b) => b.popularity - a.popularity || b.item.year - a.item.year)
    .slice(0, MAX_PERSON_CREDITS)
    .map(({ item, roles, popularity }) => ({ item, role: roles.join(', ').slice(0, 160), popularity }));
};

const actingRole = (entry: TmdbPersonCredit): string => {
  const character = trimmed(entry.character);

  return character ? `as ${character}` : '';
};

const crewRole = (entry: TmdbPersonCredit): string => trimmed(entry.job);

/**
 * A person's page, or null for someone TMDB marks as an adult performer or has no name for. Acting
 * and crew credits are listed apart; X-rated titles, talk shows and appearances as themselves are
 * left out.
 */
export const mapPersonPage = (person: TmdbPerson, imageBase: string): PersonPage | null => {
  const id = personId(person.id);
  const name = trimmed(person.name);

  if (!id || !name || person.adult === true) {
    return null;
  }

  const department = trimmed(person.known_for_department);
  const born = yearOf(person.birthday);
  const birthplace = trimmed(person.place_of_birth).slice(0, 120);
  const credits = person.combined_credits ?? {};

  return {
    person: {
      id,
      name,
      ...(department ? { department } : {}),
      ...poster(imageBase, person.profile_path),
      ...(born ? { born } : {}),
      ...(birthplace ? { birthplace } : {}),
    },
    acting: groupCredits(
      (credits.cast ?? []).filter((entry) => !AS_THEMSELVES.test(entry.character?.trim() ?? '')),
      imageBase,
      actingRole,
    ),
    crew: groupCredits(
      (credits.crew ?? []).filter((entry) => !THANKS.test(entry.job ?? '')),
      imageBase,
      crewRole,
    ),
  };
};
