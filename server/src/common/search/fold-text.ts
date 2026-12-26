/**
 * Accented letters and the plain letter each one folds to, so a search for "beyonce" finds "Beyoncé".
 * Postgres folds the stored text with translate() and the same pair, so no extension is needed.
 */
export const FOLD_FROM = 'àáâãäåāăąçćčďèéêëēėęěìíîïīįłñńňòóôõöøōőřśšşťùúûüūůűųýÿžźż';
export const FOLD_TO = 'aaaaaaaaacccdeeeeeeeeiiiiiilnnnoooooooorssstuuuuuuuuyyzzz';

const FOLDS = new Map([...FOLD_FROM].map((letter, index) => [letter, FOLD_TO[index] as string]));

/** The most words one search looks for; the rest are left out. */
export const MAX_SEARCH_WORDS = 8;

/** Lower case with accents folded, the way the database folds what it compares with. */
export const foldText = (text: string): string =>
  [...text.toLowerCase()]
    .map((letter) => FOLDS.get(letter) ?? letter)
    .join('')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** The distinct words of a search, folded, up to MAX_SEARCH_WORDS. */
export const searchWords = (q: string): string[] =>
  [...new Set(foldText(q).split(/\s+/).filter(Boolean))].slice(0, MAX_SEARCH_WORDS);

/** A LIKE pattern that finds the word anywhere, with % _ and \ taken literally. */
export const containsPattern = (word: string): string => `%${word.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;
