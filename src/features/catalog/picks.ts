/** The most titles one add takes, to the library or a playlist. The API holds the same limit. */
export const MAX_PICKS = 100;

/** The line over a picker once something is picked, such as "12 picked, up to 100". */
export const pickCountLabel = (count: number, max: number): string =>
  count >= max ? `${count} picked, the most one add takes` : `${count} picked, up to ${max}`;

/**
 * Several picked ids as one route param, such as "tmm_1,mba_2". Catalog ids never hold a comma, so
 * a sheet that takes one title by id takes several the same way.
 */
export const joinItemIds = (ids: readonly string[]): string => ids.join(',');

/** The ids in a route param: one id, several joined with commas, or nothing. */
export const splitItemIds = (param: string | string[] | undefined): string[] => {
  const raw = Array.isArray(param) ? param.join(',') : (param ?? '');

  return [...new Set(raw.split(',').map((id) => id.trim()).filter(Boolean))];
};

/** "Dune" for one title, "12 titles" for more. */
export const titlesLabel = (items: readonly { title: string }[]): string =>
  items.length === 1 ? (items[0]?.title ?? '1 title') : `${items.length} titles`;
