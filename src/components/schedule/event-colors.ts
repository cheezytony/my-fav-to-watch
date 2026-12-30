import { COLORS } from '@/theme';
import type { WatchEvent } from '@/types';

export type EventLook = { fill: string; border: string; text: string; dashed: boolean; faded: boolean };

/** Films ember, shows rose; watched ones fade, missed ones get a dashed edge, unanswered ones a yellow edge. */
export const eventLook = (event: Pick<WatchEvent, 'item' | 'status' | 'needsAnswer'>): EventLook => {
  const base = event.item.kind === 'show' ? COLORS.kind.show : COLORS.kind.movie;

  if (event.needsAnswer) {
    return { fill: base, border: COLORS.action.highlight, text: COLORS.kind.onKind, dashed: false, faded: false };
  }

  if (event.status === 'missed') {
    return { fill: 'transparent', border: COLORS.action.danger, text: COLORS.text.secondary, dashed: true, faded: false };
  }

  if (event.status === 'watched') {
    return { fill: base, border: 'transparent', text: COLORS.kind.onKind, dashed: false, faded: true };
  }

  return { fill: base, border: 'transparent', text: COLORS.kind.onKind, dashed: false, faded: false };
};
