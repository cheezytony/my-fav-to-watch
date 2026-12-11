export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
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
