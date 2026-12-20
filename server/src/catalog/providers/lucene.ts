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

/** One clause, or several joined by OR in brackets. */
const anyOf = (clauses: string[]): string =>
  clauses.length === 1 ? (clauses[0] as string) : `(${clauses.join(' OR ')})`;

/**
 * Lucene clauses for the filters, each starting with AND: the date spans on the given field, the
 * genre tags and the release countries. Values within one filter are joined by OR. Values come
 * validated, and are quoted or numeric anyway.
 */
export const filterClauses = (filters: CatalogFilters, dateField: string): string => {
  const clauses: string[] = [];

  if (filters.years?.length) {
    clauses.push(anyOf(filters.years.map(({ from, to }) => `${dateField}:[${from ?? '*'} TO ${to ?? '*'}]`)));
  }

  if (filters.genres?.length) {
    clauses.push(anyOf(filters.genres.map((genre) => `tag:${phrase(genre)}`)));
  }

  if (filters.countries?.length) {
    clauses.push(anyOf(filters.countries.map((country) => `country:${country}`)));
  }

  return clauses.map((clause) => ` AND ${clause}`).join('');
};
