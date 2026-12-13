/** The parts of MusicBrainz's search responses that the catalog reads. Upstream data is untrusted. */
export type MbArtistCredit = { name?: string; joinphrase?: string }[];

export type MbTag = { name?: string; count?: number };

export type MbReleaseGroupRef = { id?: string; 'primary-type'?: string | null };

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
