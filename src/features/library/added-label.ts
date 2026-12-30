const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const dayStart = (date: Date): number => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/**
 * When a title went on the shelf, as the library table's Added column says it: "Today", "Yesterday",
 * "22 Dec" this year, or "22 Dec 2025" for an earlier year. Days are the viewer's own.
 */
export const addedLabel = (iso: string, now: Date = new Date()): string => {
  const added = new Date(iso);

  if (Number.isNaN(added.getTime())) {
    return '';
  }

  const days = Math.round((dayStart(now) - dayStart(added)) / 86_400_000);

  if (days <= 0) {
    return 'Today';
  }

  if (days === 1) {
    return 'Yesterday';
  }

  const label = `${added.getDate()} ${MONTHS[added.getMonth()]}`;

  return added.getFullYear() === now.getFullYear() ? label : `${label} ${added.getFullYear()}`;
};
