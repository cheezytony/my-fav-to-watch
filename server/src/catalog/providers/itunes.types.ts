/** The fields of the iTunes Search API this app reads. Every field may be missing. */
export type ItunesResult = {
  wrapperType?: string;
  collectionType?: string;
  kind?: string;
  collectionId?: number;
  artistId?: number;
  discNumber?: number;
  trackNumber?: number;
  trackId?: number;
  artistName?: string;
  collectionName?: string;
  trackName?: string;
  artworkUrl100?: string;
  releaseDate?: string;
  primaryGenreName?: string;
  trackCount?: number;
  trackTimeMillis?: number;
};

export type ItunesSearch = { resultCount?: number; results?: ItunesResult[] };
