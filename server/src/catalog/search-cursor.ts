import { CATALOG_KINDS, type CatalogKind } from './catalog-item.js';

/**
 * Where the next page of a search starts in each kind's own results. Kinds left out have no more
 * results. No cursor at all means the first page of every kind the search covers.
 */
export type SearchCursor = Partial<Record<CatalogKind, number>>;

/** How deep paging goes in any one kind. The sources get slow and thin well before this. */
export const MAX_KIND_OFFSET = 200;

const LETTER_BY_KIND: Record<CatalogKind, string> = { movie: 'm', show: 's', album: 'a', track: 't' };

const KIND_BY_LETTER = new Map(CATALOG_KINDS.map((kind) => [LETTER_BY_KIND[kind], kind]));

/** "m6.s6.a3", one part per kind with more results. Validated in the DTO, read by parseCursor. */
export const CURSOR_PATTERN = /^[msat]\d{1,3}(\.[msat]\d{1,3}){0,3}$/;

/** The cursor text sent back to the app, or null when no kind has more. */
export const encodeCursor = (cursor: SearchCursor): string | null => {
  const parts = CATALOG_KINDS.flatMap((kind) => {
    const offset = cursor[kind];

    return offset !== undefined ? [`${LETTER_BY_KIND[kind]}${offset}`] : [];
  });

  return parts.length ? parts.join('.') : null;
};

/** Reads a cursor the API handed out: undefined for none, null for one that is malformed, repeats a kind or goes too deep. */
export const parseCursor = (text: string | undefined): SearchCursor | null | undefined => {
  if (text === undefined) {
    return undefined;
  }

  if (!CURSOR_PATTERN.test(text)) {
    return null;
  }

  const cursor: SearchCursor = {};

  for (const part of text.split('.')) {
    const kind = KIND_BY_LETTER.get(part[0]);
    const offset = Number(part.slice(1));

    if (!kind || cursor[kind] !== undefined || offset > MAX_KIND_OFFSET) {
      return null;
    }

    cursor[kind] = offset;
  }

  return cursor;
};
