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
