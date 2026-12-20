import { countryCode } from '../catalog-filters.js';
import type { CatalogItem } from '../catalog-item.js';
import { formatTrackLength, normalize, plural, titleCase, yearOf } from '../text.js';
import type { MbArtistCredit, MbRecording, MbRelease, MbTag } from './musicbrainz.types.js';

export const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_GENRES = 2;

/** "Wizkid" + " feat. " + "Tems" → "Wizkid feat. Tems". */
export const artistName = (credit: MbArtistCredit | undefined): string =>
  (credit ?? [])
    .map((part) => `${part.name ?? ''}${part.joinphrase ?? ''}`)
    .join('')
    .trim();

export const topTags = (tags: MbTag[] | undefined): string[] =>
  [...(tags ?? [])]
    .filter((tag) => tag.name && (tag.count ?? 0) > 0)
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
    .slice(0, MAX_GENRES)
    .map((tag) => titleCase(tag.name as string));

const releaseCountry = (release: MbRelease | undefined): { country?: string } => {
  const code = countryCode(release?.country);

  return code ? { country: code } : {};
};

export const coverUrl = (coverBase: string, releaseGroupId: string | undefined): { imageUrl?: string } =>
  releaseGroupId && MBID.test(releaseGroupId)
    ? { imageUrl: `${coverBase}/release-group/${releaseGroupId}/front-250` }
    : {};

/**
 * Albums from a release search. One album has many releases (editions, countries), so they are
 * folded into their release group, keeping the best-ranked release's title and track count.
 */
export const mapMbAlbums = (releases: MbRelease[], coverBase: string, limit: number): CatalogItem[] => {
  const seen = new Set<string>();
  const items: CatalogItem[] = [];

  for (const release of releases) {
    const groupId = release['release-group']?.id;
    const title = release.title?.trim();
    const year = yearOf(release.date);
    const creator = artistName(release['artist-credit']);

    if (!groupId || !MBID.test(groupId) || seen.has(groupId) || !title || !year || !creator) {
      continue;
    }

    seen.add(groupId);
    items.push({
      id: `mba_${groupId}`,
      kind: 'album',
      title,
      creator,
      year,
      genres: topTags(release.tags),
      ...releaseCountry(release),
      detail: release['track-count'] ? plural(release['track-count'], 'track') : '',
      ...coverUrl(coverBase, groupId),
      source: 'musicbrainz',
    });

    if (items.length === limit) {
      break;
    }
  }

  return items;
};

/** The album a recording belongs to: its earliest official album release, else its first release. */
export const homeRelease = (releases: MbRelease[] | undefined): MbRelease | undefined => {
  const all = releases ?? [];
  const albums = all
    .filter((release) => release.status === 'Official' && release['release-group']?.['primary-type'] === 'Album')
    .sort((a, b) => (yearOf(a.date) ?? 9999) - (yearOf(b.date) ?? 9999));

  return albums[0] ?? all[0];
};

/** Tracks from a recording search, one per title and artist: MusicBrainz lists live cuts and re-releases apart. */
export const mapMbTracks = (recordings: MbRecording[], coverBase: string, limit: number): CatalogItem[] => {
  const seen = new Set<string>();
  const items: CatalogItem[] = [];

  for (const recording of recordings) {
    const title = recording.title?.trim();
    const creator = artistName(recording['artist-credit']);
    const year = yearOf(recording['first-release-date']);
    const key = `${normalize(title ?? '')}|${normalize(creator)}`;

    if (!recording.id || !MBID.test(recording.id) || !title || !creator || !year || seen.has(key)) {
      continue;
    }

    seen.add(key);

    const release = homeRelease(recording.releases);
    const album = release?.title?.trim();

    items.push({
      id: `mbt_${recording.id}`,
      kind: 'track',
      title,
      creator,
      ...(album && normalize(album) !== normalize(title) ? { album } : {}),
      year,
      genres: topTags(recording.tags),
      ...releaseCountry(release),
      detail: formatTrackLength(recording.length),
      ...coverUrl(coverBase, release?.['release-group']?.id),
      source: 'musicbrainz',
    });

    if (items.length === limit) {
      break;
    }
  }

  return items;
};
