export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  /** Where a catalog search came from: the live catalog database, or the catalog built into the app. */
  source?: 'live' | 'local';
};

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
