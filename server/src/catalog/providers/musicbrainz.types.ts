/** The parts of MusicBrainz's search responses that the catalog reads. Upstream data is untrusted. */
export type MbArtistCredit = { name?: string; joinphrase?: string; artist?: { id?: string; name?: string } }[];

export type MbTag = { name?: string; count?: number };

export type MbReleaseGroupRef = {
  id?: string;
  title?: string;
  'primary-type'?: string | null;
  'secondary-types'?: string[];
  'first-release-date'?: string;
  'artist-credit'?: MbArtistCredit;
  /** Genres voted on the group, when a browse asks for them. */
  genres?: MbTag[];
};

export type MbRelease = {
  id?: string;
  title?: string;
  status?: string;
  date?: string;
  /** Where this edition came out, an ISO code or a region code such as XW for worldwide. */
  country?: string;
  'track-count'?: number;
  'artist-credit'?: MbArtistCredit;
  'release-group'?: MbReleaseGroupRef;
  tags?: MbTag[];
  /** Discs with their tracks, when a lookup or browse asks for recordings. */
  media?: { position?: number; tracks?: MbTrack[] }[];
};

export type MbTrack = {
  id?: string;
  position?: number;
  title?: string;
  length?: number | null;
  'artist-credit'?: MbArtistCredit;
  recording?: {
    id?: string;
    title?: string;
    length?: number | null;
    'first-release-date'?: string;
    'artist-credit'?: MbArtistCredit;
  };
};

export type MbReleaseSearch = { releases?: MbRelease[] };

export type MbRecording = {
  id?: string;
  title?: string;
  length?: number | null;
  'first-release-date'?: string;
  'artist-credit'?: MbArtistCredit;
  releases?: MbRelease[];
  tags?: MbTag[];
};

export type MbRecordingSearch = { recordings?: MbRecording[] };

/** A browse of an artist's release groups or a release group's releases. */
export type MbReleaseGroupBrowse = { 'release-group-count'?: number; 'release-groups'?: MbReleaseGroupRef[] };

export type MbReleaseBrowse = { releases?: MbRelease[] };

export type MbArtist = {
  id?: string;
  name?: string;
  type?: string;
  country?: string;
  'life-span'?: { begin?: string; end?: string; ended?: boolean };
  genres?: MbTag[];
};
