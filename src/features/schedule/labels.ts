import type { WatchEvent } from '@/types';
import { formatTime, sameDay } from './calendar';

/** "S1 E3" for an episode, empty for a film. */
export const episodeCode = (event: Pick<WatchEvent, 'season' | 'episode'>): string =>
  event.season !== null && event.episode !== null ? `S${event.season} E${event.episode}` : '';

/** "S1 E3: Half Loop" for an episode, the runtime-free title line for a film. */
export const eventSubtitle = (event: Pick<WatchEvent, 'season' | 'episode' | 'episodeTitle'>): string => {
  const code = episodeCode(event);

  return code && event.episodeTitle ? `${code}: ${event.episodeTitle}` : code;
};

/** "8:00 PM to 8:55 PM", with the day when it ends on another one. */
export const timeRange = (event: Pick<WatchEvent, 'startsAt' | 'endsAt'>): string => {
  const [start, end] = [new Date(event.startsAt), new Date(event.endsAt)];
  const endLabel = sameDay(start, end) ? formatTime(end) : `${end.toLocaleDateString([], { weekday: 'short' })} ${formatTime(end)}`;

  return `${formatTime(start)} to ${endLabel}`;
};

/** "Thu, Dec 31 at 8:00 PM". */
export const whenLabel = (iso: string): string => {
  const date = new Date(iso);

  return `${date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} at ${formatTime(date)}`;
};

/** What state a watch is in, said plainly. */
export const statusLabel = (event: Pick<WatchEvent, 'status' | 'needsAnswer'>): string => {
  if (event.needsAnswer) {
    return 'Waiting for your answer';
  }

  switch (event.status) {
    case 'watched':
      return 'Watched';
    case 'missed':
      return 'Missed';
    case 'planned':
      return 'Planned';
  }
};

/** Placed by hand, or filled in by a series and free to move while it's still ahead. */
export const placementLabel = (event: Pick<WatchEvent, 'pinned' | 'planId' | 'status' | 'startsAt'>, now = Date.now()): string => {
  if (!event.planId || event.pinned) {
    return 'Placed by you. It stays put.';
  }

  return event.status === 'planned' && Date.parse(event.startsAt) > now
    ? 'Filled in by the series. It moves when your times change.'
    : 'Filled in by the series.';
};
