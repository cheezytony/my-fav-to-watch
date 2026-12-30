import type { WeeklySlot } from '@/types';
import { minutesLabel } from './calendar';

/** Weekdays as the app lists them, Monday first. 0 is Sunday. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** Watch times move in half hours. */
export const SLOT_STEP = 30;

/** A new watch time on an empty day: 8 to 10 PM. */
export const NEW_SLOT = { start: 20 * 60, end: 22 * 60 };

export const slotLabel = (slot: Pick<WeeklySlot, 'start' | 'end'>): string =>
  `${minutesLabel(slot.start)} to ${slot.end >= 24 * 60 ? 'midnight' : minutesLabel(slot.end)}`;

export const slotsOn = (slots: WeeklySlot[], day: number): WeeklySlot[] =>
  slots.filter((slot) => slot.day === day).sort((a, b) => a.start - b.start);

/** Adds a watch time to a day: 8 to 10 PM on an empty day, else up to two hours after the day's last one. */
export const addSlot = (slots: WeeklySlot[], day: number): WeeklySlot[] => {
  const last = slotsOn(slots, day).at(-1);

  if (!last) {
    return [...slots, { day, ...NEW_SLOT }];
  }

  const start = last.end + SLOT_STEP;
  const end = Math.min(24 * 60, start + 2 * 60);

  return end - start >= SLOT_STEP ? [...slots, { day, start, end }] : slots;
};

/** Moves one end of a watch time by a step, keeping it at least half an hour long and inside the day. */
export const nudgeSlot = (slot: WeeklySlot, edge: 'start' | 'end', step: number): WeeklySlot => {
  if (edge === 'start') {
    return { ...slot, start: Math.min(slot.end - SLOT_STEP, Math.max(0, slot.start + step)) };
  }

  return { ...slot, end: Math.max(slot.start + SLOT_STEP, Math.min(24 * 60, slot.end + step)) };
};

/** The same day's watch times joined where they overlap, so the server gets clean ones. */
export const tidySlots = (slots: WeeklySlot[]): WeeklySlot[] =>
  WEEK_ORDER.flatMap((day) =>
    slotsOn(slots, day).reduce<WeeklySlot[]>((joined, slot) => {
      const last = joined.at(-1);

      if (last && slot.start <= last.end) {
        last.end = Math.max(last.end, slot.end);
      } else {
        joined.push({ ...slot });
      }

      return joined;
    }, []),
  );

/** Hours a week of watch time, rounded to the half hour. */
export const weeklyHours = (slots: WeeklySlot[]): number =>
  Math.round((tidySlots(slots).reduce((total, slot) => total + slot.end - slot.start, 0) / 60) * 2) / 2;
