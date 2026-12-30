import { addDays, DAY_MINUTES, localDayKey, localParts, MINUTE_MS, zonedToUtc } from './zoned-time.js';

/** A weekly watch time: a weekday (0 is Sunday) and minutes after local midnight, end after start. */
export type WeeklySlot = { day: number; start: number; end: number };

/** From and to as epoch milliseconds, end after start. */
export type Interval = { start: number; end: number };

export type QueuedEpisode = { season: number; episode: number; title: string; minutes: number };

/** One series' next episodes in order, and how many of them fit in a day. */
export type SeriesQueue = {
  planId: string;
  perDay: number;
  episodes: QueuedEpisode[];
  /** Episodes of this series already fixed on a day (placed by hand, or under way), by local day. */
  fixedPerDay?: Record<string, number>;
};

export type Placement = QueuedEpisode & { planId: string; start: number; end: number };

/** New episodes start on a 5-minute mark, so a calendar reads 8:05, not 8:03. */
const STEP_MS = 5 * MINUTE_MS;

const ceilToStep = (time: number): number => Math.ceil(time / STEP_MS) * STEP_MS;

/** Every watch time between from and to, as instants, in order, the first one cut to start at from. */
export const slotWindows = (slots: WeeklySlot[], timeZone: string, from: number, to: number): Interval[] => {
  if (slots.length === 0 || to <= from) {
    return [];
  }

  const today = localParts(from, timeZone);
  const windows: Interval[] = [];
  const days = Math.ceil((to - from) / (DAY_MINUTES * MINUTE_MS)) + 1;

  for (let offset = 0; offset <= days; offset += 1) {
    const date = addDays(today, offset);

    for (const slot of slots.filter((entry) => entry.day === date.weekday)) {
      const start = Math.max(zonedToUtc(date, slot.start, timeZone), from);
      const end = Math.min(zonedToUtc(date, slot.end, timeZone), to);

      if (end > start) {
        windows.push({ start, end });
      }
    }
  }

  return mergeIntervals(windows);
};

/** Sorted, with overlapping or touching intervals joined. */
export const mergeIntervals = (intervals: Interval[]): Interval[] => {
  const sorted = [...intervals].filter((entry) => entry.end > entry.start).sort((a, b) => a.start - b.start);
  const merged: Interval[] = [];

  for (const interval of sorted) {
    const last = merged[merged.length - 1];

    if (last && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }

  return merged;
};

/** The parts of the windows that nothing busy covers. */
export const freeIntervals = (windows: Interval[], busy: Interval[]): Interval[] => {
  const taken = mergeIntervals(busy);
  const free: Interval[] = [];

  for (const window of mergeIntervals(windows)) {
    let cursor = window.start;

    for (const block of taken) {
      if (block.end <= cursor || block.start >= window.end) {
        continue;
      }

      if (block.start > cursor) {
        free.push({ start: cursor, end: block.start });
      }

      cursor = Math.max(cursor, block.end);
    }

    if (cursor < window.end) {
      free.push({ start: cursor, end: window.end });
    }
  }

  return free;
};

/**
 * Fills free time with series episodes, in each series' order. Several series take turns, so two
 * shows started together both move along. An episode only goes where it fits whole, and a series
 * stops for the day once it has its episodes for that day.
 */
export const fillSeries = (free: Interval[], queues: SeriesQueue[], timeZone: string): Placement[] => {
  const heads = queues.map(() => 0);
  const perDay = queues.map((queue) => new Map(Object.entries(queue.fixedPerDay ?? {})));
  const placements: Placement[] = [];
  let turn = 0;

  for (const interval of free) {
    let cursor = ceilToStep(interval.start);

    while (cursor < interval.end) {
      const day = localDayKey(cursor, timeZone);
      let placed = false;

      for (let step = 0; step < queues.length; step += 1) {
        const index = (turn + step) % queues.length;
        const queue = queues[index];
        const next = queue.episodes[heads[index]];
        const used = perDay[index].get(day) ?? 0;

        if (!next || used >= queue.perDay) {
          continue;
        }

        const end = cursor + next.minutes * MINUTE_MS;

        if (end > interval.end) {
          continue;
        }

        placements.push({ ...next, planId: queue.planId, start: cursor, end });
        heads[index] += 1;
        perDay[index].set(day, used + 1);
        turn = index + 1;
        cursor = end;
        placed = true;
        break;
      }

      if (!placed) {
        break;
      }
    }
  }

  return placements;
};
