/**
 * A query value that may be given once, as a comma list ("Action,Sci-fi") or repeated
 * (?genre=Action&genre=Sci-fi), as a tidy list without blanks or repeats.
 */
export const listParam = ({ value }: { value: unknown }): unknown => {
  const parts = (Array.isArray(value) ? value : [value])
    .filter((part): part is string => typeof part === 'string')
    .flatMap((part) => part.split(','))
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  return [...new Set(parts)];
};

/** Letters, digits, spaces and & + ' -, never Lucene or other query syntax. */
export const GENRE_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} &+'-]*$/u;
