export type ApiErrorBody = { code: string; message: string; details?: unknown };

export type Envelope<T, M = Record<string, unknown> | null> = {
  data: T | null;
  meta: M | null;
  error: ApiErrorBody | null;
};

export const ok = <T, M extends Record<string, unknown> | null>(data: T, meta: M): Envelope<T, M> => ({
  data,
  meta,
  error: null,
});

export const fail = (error: ApiErrorBody): Envelope<null, null> => ({ data: null, meta: null, error });
