import type { CatalogItem } from '../catalog-item.js';
import type { ArtistPage, CatalogCredit, TitleDetails } from '../browse/browse.types.js';
import { countryCode } from '../catalog-filters.js';
import { formatTrackLength, normalize, plural, yearOf } from '../text.js';
import { artistName, coverUrl, homeRelease, mapMbTracks, MBID, topTags } from './musicbrainz.mapper.js';
import type {
  MbArtist,
  MbArtistCredit,
  MbRecording,
  MbRelease,
  MbReleaseGroupRef,
  MbTrack,
} from './musicbrainz.types.js';

/**
 * Release groups an artist page leaves out: other people's compilations of their songs, remixes,
 * interviews and the like. Live albums, mixtapes and soundtracks stay.
 */
const LEFT_OUT = new Set([
  'compilation',
  'dj-mix',
  'remix',
  'interview',
  'audiobook',
  'audio drama',
  'spokenword',
  'demo',
  'field recording',
]);

/** Shown on a release that isn't a plain studio release. */
const KEPT_LABEL: Record<string, string> = { live: 'Live', 'mixtape/street': 'Mixtape', soundtrack: 'Soundtrack' };

/** The artists credited, each with the id that opens their page. */
export const mbArtistCredits = (credit: MbArtistCredit | undefined): CatalogCredit[] => {
  const seen = new Set<string>();

  return (credit ?? []).flatMap((part) => {
    const id = part.artist?.id;
    const name = (part.name ?? part.artist?.name ?? '').trim();

    if (!id || !MBID.test(id) || !name || seen.has(id)) {
      return [];
    }

    seen.add(id);

    return [{ id: `mbr_${id}`, name, role: 'artist' as const }];
  });
};

/** The edition a tracklist comes from: the earliest official one, else the earliest of any. */
const mainRelease = (releases: MbRelease[]): MbRelease | undefined => {
  const byDate = [...releases].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));

  return (
    byDate.find((release) => release.status === 'Official' && release.media?.length) ??
    byDate.find((release) => release.media?.length)
  );
};

const trackItem = (
  track: MbTrack,
  album: CatalogItem,
  releaseCredit: MbArtistCredit | undefined,
): CatalogItem | null => {
  const recording = track.recording;
  const id = recording?.id;
  const title = (track.title ?? recording?.title ?? '').trim();
  const creator = artistName(track['artist-credit'] ?? recording?.['artist-credit'] ?? releaseCredit);

  if (!id || !MBID.test(id) || !title) {
    return null;
  }

  return {
    id: `mbt_${id}`,
    kind: 'track',
    title,
    creator: creator || album.creator,
    ...(normalize(album.title) !== normalize(title) ? { album: album.title } : {}),
    year: yearOf(recording?.['first-release-date']) ?? album.year,
    genres: [],
    ...(album.country ? { country: album.country } : {}),
    detail: formatTrackLength(track.length ?? recording?.length),
    ...(album.imageUrl ? { imageUrl: album.imageUrl } : {}),
    source: 'musicbrainz',
  };
};

/**
 * An album from a browse of its release group's releases: the album, its artists and the tracklist
 * of its first official edition. Null when the group has no usable release.
 */
export const mapMbAlbumDetails = (groupId: string, releases: MbRelease[], coverBase: string): TitleDetails | null => {
  const release = mainRelease(releases);
  const group = release?.['release-group'];
  const title = (group?.title ?? release?.title ?? '').trim();
  const credit = group?.['artist-credit'] ?? release?.['artist-credit'];
  const creator = artistName(credit);
  const years = releases.map((each) => yearOf(each.date)).filter((year): year is number => year !== null);
  const year = yearOf(group?.['first-release-date']) ?? (years.length ? Math.min(...years) : null);

  if (!release || !MBID.test(groupId) || !title || !creator || !year) {
    return null;
  }

  const tracks = (release.media ?? []).flatMap((disc) => disc.tracks ?? []);
  const country = countryCode(release.country);
  const item: CatalogItem = {
    id: `mba_${groupId}`,
    kind: 'album',
    title,
    creator,
    year,
    genres: topTags(release.tags),
    ...(country ? { country } : {}),
    detail: tracks.length ? plural(tracks.length, 'track') : '',
    ...coverUrl(coverBase, groupId),
    source: 'musicbrainz',
  };

  return {
    item,
    people: mbArtistCredits(credit),
    tracks: tracks
      .map((track) => trackItem(track, item, credit))
      .filter((track): track is CatalogItem => track !== null),
  };
};

/** A track from a recording lookup, with its artists and the album it first came out on. */
export const mapMbTrackDetails = (recording: MbRecording, coverBase: string): TitleDetails | null => {
  const [item] = mapMbTracks([recording], coverBase, 1);

  if (!item) {
    return null;
  }

  const release = homeRelease(recording.releases);
  const groupId = release?.['release-group']?.id;
  const albumTitle = release?.['release-group']?.title?.trim() ?? release?.title?.trim();

  return {
    item,
    people: mbArtistCredits(recording['artist-credit']),
    ...(groupId && MBID.test(groupId) && albumTitle ? { album: { id: `mba_${groupId}`, title: albumTitle } } : {}),
  };
};

const releaseItem = (group: MbReleaseGroupRef, fallbackCreator: string, coverBase: string): CatalogItem | null => {
  const id = group.id;
  const title = group.title?.trim();
  const year = yearOf(group['first-release-date']);
  const kept = (group['secondary-types'] ?? []).map((type) => type.toLowerCase());

  if (!id || !MBID.test(id) || !title || !year || kept.some((type) => LEFT_OUT.has(type))) {
    return null;
  }

  const label = kept.map((type) => KEPT_LABEL[type]).find(Boolean);

  return {
    id: `mba_${id}`,
    kind: 'album',
    title,
    creator: artistName(group['artist-credit']) || fallbackCreator,
    year,
    genres: topTags(group.genres),
    detail: label ?? '',
    ...coverUrl(coverBase, id),
    source: 'musicbrainz',
  };
};

/** Newest first, then by title, so a year's releases keep a steady order. */
const newestFirst = (items: CatalogItem[]): CatalogItem[] =>
  [...items].sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));

/** An artist and their albums, EPs and singles, or null when MusicBrainz has no name for them. */
export const mapMbArtistPage = (
  artist: MbArtist,
  groups: MbReleaseGroupRef[],
  coverBase: string,
): ArtistPage | null => {
  const name = artist.name?.trim();

  if (!artist.id || !MBID.test(artist.id) || !name) {
    return null;
  }

  const byType = (type: string): CatalogItem[] =>
    newestFirst(
      groups
        .filter((group) => (group['primary-type'] ?? '').toLowerCase() === type)
        .map((group) => releaseItem(group, name, coverBase))
        .filter((item): item is CatalogItem => item !== null),
    );
  const country = countryCode(artist.country);
  const since = yearOf(artist['life-span']?.begin);

  return {
    artist: {
      id: `mbr_${artist.id}`,
      name,
      ...(artist.type ? { type: artist.type } : {}),
      ...(country ? { country } : {}),
      ...(since ? { since } : {}),
      genres: topTags(artist.genres),
    },
    albums: byType('album'),
    eps: byType('ep'),
    singles: byType('single'),
  };
};
