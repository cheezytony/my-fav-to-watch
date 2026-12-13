import type { CatalogFilters } from '../catalog-filters.js';
import { normalize } from '../text.js';

/**
 * Builds a MusicBrainz (Lucene) query from free text: each word is searched in the title and the
 * artist name, and words of five letters or more also match with one typo. Lucene syntax in the
 * input is dropped, so typed text can never change the query's structure.
 */
export const fuzzyQuery = (text: string, titleField: string): string => {
  const words = normalize(text).split(' ').filter(Boolean).slice(0, 8);
  const terms = words.map((word) => (word.length >= 5 ? `${word}~1` : word)).join(' ');

  return `(${titleField}:(${terms}) OR artist:(${terms}))`;
};

/** A quoted Lucene phrase; quotes and backslashes are escaped so the value stays one term. */
const phrase = (text: string): string => `"${text.toLowerCase().replace(/["\\]/g, (char) => `\\${char}`)}"`;

/**
 * Lucene clauses for the filters, each starting with AND: a date range on the given field, a tag
 * for the genre and the release country. Values come validated, and are quoted or numeric anyway.
 */
export const filterClauses = (filters: CatalogFilters, dateField: string): string => {
  const clauses: string[] = [];

  if (filters.yearFrom !== undefined || filters.yearTo !== undefined) {
    clauses.push(`${dateField}:[${filters.yearFrom ?? '*'} TO ${filters.yearTo ?? '*'}]`);
  }

  if (filters.genre) {
    clauses.push(`tag:${phrase(filters.genre)}`);
  }

  if (filters.country) {
    clauses.push(`country:${filters.country}`);
  }

  return clauses.map((clause) => ` AND ${clause}`).join('');
};
