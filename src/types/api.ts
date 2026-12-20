export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  /** Set on catalog searches, which come from the API. */
  source?: CatalogSource;
  /** Credit line the catalog API asks apps to show next to its results. */
  attribution?: string;
  /** Set on library lists: the genres and countries across the whole library, A to Z. */
  facets?: { genres: string[]; countries: string[] };
};

export type CatalogSource = 'api';

export type ApiError = {
  code: string;
  message: string;
  details?: Record<string, string>;
};

export type ApiEnvelope<T> = {
  data: T | null;
  meta: PaginationMeta | null;
  error: ApiError | null;
};

export type Paginated<T> = {
  items: T;
  meta: PaginationMeta;
};
