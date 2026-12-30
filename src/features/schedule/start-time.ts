import type { WeeklySlot } from '@/types';
import { addDays, startOfDay } from './calendar';

const QUARTER_MS = 15 * 60_000;

/**
 * Where a new watch starts by default: the start of the next watch time today or later, or the
 * next quarter hour from now when no watch times are set.
 */
export const suggestedStart = (slots: WeeklySlot[], now = new Date()): Date => {
  const soon = new Date(Math.ceil(now.getTime() / QUARTER_MS) * QUARTER_MS);

  for (let offset = 0; offset < 8; offset += 1) {
    const day = addDays(startOfDay(now), offset);
    const times = slots.filter((slot) => slot.day === day.getDay()).sort((a, b) => a.start - b.start);

    for (const slot of times) {
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(slot.start / 60), slot.start % 60);
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(slot.end / 60), slot.end % 60);

      if (end > soon) {
        return start > soon ? start : soon;
      }
    }
  }

  return soon;
};
