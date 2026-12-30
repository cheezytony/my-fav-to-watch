import { DAY_MINUTES, formatTime } from './calendar';

/**
 * Where a watch dragged across the calendar lands. Times snap to a step, keep the watch's length,
 * and stay inside the day it is dropped on.
 */

type Timed = { startsAt: string; endsAt: string; status: string };

/** A quarter hour in the week and day views; the hour view moves in five minutes. */
export const GRID_STEP = 15;

export const HOUR_STEP = 5;

/** Only watches still to come move by dragging: ones under way, past or answered stay put. */
export const canDrag = (event: Timed, now = Date.now()): boolean =>
  event.status === 'planned' && Date.parse(event.startsAt) > now;

export type DropTarget = {
  startsAt: Date;
  endsAt: Date;
  /** It would start before now, so the drop is refused. */
  past: boolean;
  /** It would land somewhere other than where it is. */
  changed: boolean;
};

/** The watch at a new start, the same length as before. */
export const dropTarget = (event: Timed, startsAt: Date, now = Date.now()): DropTarget => {
  const length = Date.parse(event.endsAt) - Date.parse(event.startsAt);

  return {
    startsAt,
    endsAt: new Date(startsAt.getTime() + length),
    past: startsAt.getTime() < now,
    changed: startsAt.getTime() !== Date.parse(event.startsAt),
  };
};

type GridMove = {
  /** Columns across: a day each in the week view. */
  days: number;
  /** Minutes down the column, from how far the pointer moved. */
  minutes: number;
  step: number;
  /** The earliest and latest start the view can show, in minutes after midnight. */
  min?: number;
  max?: number;
};

/**
 * The start a watch lands on after a drag in a time column. The new start snaps to the step and
 * stays within the view; a drag shorter than half a step, in the same column, leaves it where it is.
 */
export const gridDropStart = (startsAt: Date, { days, minutes, step, min = 0, max = DAY_MINUTES - step }: GridMove): Date => {
  if (days === 0 && Math.abs(minutes) < step / 2) {
    return startsAt;
  }

  const minute = startsAt.getHours() * 60 + startsAt.getMinutes() + minutes;
  const snapped = Math.min(max, Math.max(min, Math.round(minute / step) * step));

  return new Date(startsAt.getFullYear(), startsAt.getMonth(), startsAt.getDate() + days, Math.floor(snapped / 60), snapped % 60);
};

/** The same time of day on another day, for a drop in the month view. */
export const dayDropStart = (startsAt: Date, day: Date): Date =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), startsAt.getHours(), startsAt.getMinutes());

/** "Thu 9:15 PM", for the drop preview and the Undo pop-up. */
export const dropLabel = (startsAt: Date): string => `${startsAt.toLocaleDateString([], { weekday: 'short' })} ${formatTime(startsAt)}`;

/** Which of `count` equal columns, `width` each with `gap` between, holds `x`; null when outside. */
export const columnAt = (x: number, width: number, count: number, gap = 0): number | null => {
  if (x < 0 || width <= 0) {
    return null;
  }

  const column = Math.floor(x / (width + gap));

  return column < count ? column : null;
};

/** Which row, by its top and height, holds `y`; null when outside them all. */
export const rowAt = (y: number, rows: { y: number; height: number }[]): number | null => {
  const index = rows.findIndex((row) => y >= row.y && y < row.y + row.height);

  return index >= 0 ? index : null;
};
