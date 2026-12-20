/** The most titles one add takes, to the library or a playlist. The API holds the same limit. */
export const MAX_PICKS = 100;

/** The line over a picker once something is picked, such as "12 picked, up to 100". */
export const pickCountLabel = (count: number, max: number): string =>
  count >= max ? `${count} picked, the most one add takes` : `${count} picked, up to ${max}`;
