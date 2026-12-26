/**
 * How much of a long list shows: just its heading (collapsed), the first few rows (preview), or
 * every row (expanded). The heading folds and unfolds the list; the button under it moves between
 * the preview and the whole list.
 */
export type ListView = 'collapsed' | 'preview' | 'expanded';

/** About five rows fit in a preview, enough to see what's there without scrolling past it. */
export const PREVIEW_ROWS = 5;

/** How many rows show in a view. A list no longer than the preview shows whole once it's open. */
export const visibleRowCount = (view: ListView, total: number, previewRows: number = PREVIEW_ROWS): number => {
  if (view === 'collapsed') {
    return 0;
  }

  if (view === 'preview') {
    return Math.min(total, previewRows);
  }

  return total;
};

/** Whether the list has more rows than its preview, so the preview and the whole list differ. */
export const hasMoreThanPreview = (total: number, previewRows: number = PREVIEW_ROWS): boolean => total > previewRows;

/**
 * Pressing the heading: an open list folds away, and a folded one opens back to how it was open
 * last, the preview or the whole list.
 */
export const toggleCollapsed = (view: ListView, lastOpen: Exclude<ListView, 'collapsed'>): ListView =>
  view === 'collapsed' ? lastOpen : 'collapsed';

/**
 * The button under an open list: Show all from the preview, Show fewer from the whole list. None
 * when the list is folded or no longer than its preview.
 */
export const resizeAction = (
  view: ListView,
  total: number,
  previewRows: number = PREVIEW_ROWS,
): { to: Exclude<ListView, 'collapsed'>; label: string } | null => {
  if (view === 'collapsed' || !hasMoreThanPreview(total, previewRows)) {
    return null;
  }

  return view === 'preview' ? { to: 'expanded', label: `Show all ${total}` } : { to: 'preview', label: 'Show fewer' };
};
