import type { ApiError, PaginationMeta } from '@/types';

export type MockRequest = {
  method: string;
  path: string;
  params: Record<string, string>;
  query: Record<string, string>;
  body: Record<string, unknown>;
  userId: string | null;
};

export type MockResponse = {
  status: number;
  data: unknown;
  meta: PaginationMeta | null;
  error: ApiError | null;
};

export class MockHttpError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string>;

  public constructor(status: number, code: string, message: string, details?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const ok = (data: unknown, meta: PaginationMeta | null = null, status = 200): MockResponse => ({
  status,
  data,
  meta,
  error: null,
});

export const notFound = (what: string): MockHttpError => new MockHttpError(404, 'NOT_FOUND', `${what} was not found.`);

export const forbidden = (message: string): MockHttpError => new MockHttpError(403, 'FORBIDDEN', message);

export const badRequest = (message: string, details?: Record<string, string>): MockHttpError =>
  new MockHttpError(400, 'VALIDATION_FAILED', message, details);

export const requireUser = (request: MockRequest): string => {
  if (!request.userId) {
    throw new MockHttpError(401, 'UNAUTHORIZED', 'Please sign in again.');
  }

  return request.userId;
};

export const paginate = <T>(rows: T[], query: Record<string, string>, defaultSize = 20): { items: T[]; meta: PaginationMeta } => {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.pageSize ?? defaultSize) || defaultSize));
  const total = rows.length;
  const start = (page - 1) * pageSize;

  return {
    items: rows.slice(start, start + pageSize),
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const makeInviteCode = (): string => {
  const pick = (): string => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  const part = (): string => Array.from({ length: 4 }, pick).join('');

  return `${part()}-${part()}`;
};

export const makeId = (prefix: string): string => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const normalizeCode = (code: string): string => {
  const compact = code.toUpperCase().replace(/[^A-Z0-9]/g, '');

  return compact.length === 8 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact;
};
