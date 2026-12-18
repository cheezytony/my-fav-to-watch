/** The page a horizontal pager shows for a scroll offset, rounded to the nearest page and kept in range. */
export const pageForOffset = (offsetX: number, pageWidth: number, pageCount: number): number => {
  if (pageCount <= 0 || pageWidth <= 0) {
    return 0;
  }

  return Math.min(pageCount - 1, Math.max(0, Math.round(offsetX / pageWidth)));
};
