/**
 * Calendar maths in the device's own time zone: which days a view covers, how to step through them,
 * and where events sit in a day. Weeks start on Monday.
 */

export type CalendarView = 'month' | 'week' | 'day' | 'hour';

export const CALENDAR_VIEWS: { value: CalendarView; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
  { value: 'hour', label: 'Hour' },
];

export type TimeRange = { from: Date; to: Date };

const MINUTE_MS = 60_000;

export const DAY_MINUTES = 24 * 60;

export const startOfDay = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const addDays = (date: Date, days: number): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes());

/** Monday of the week the date is in. */
export const startOfWeek = (date: Date): Date => {
  const day = startOfDay(date);

  return addDays(day, -((day.getDay() + 6) % 7));
};

export const startOfMonth = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), 1);

export const startOfHour = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours());

export const sameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Six weeks of days, Monday first, covering the month the date is in. */
export const monthGrid = (date: Date): Date[][] => {
  const first = startOfWeek(startOfMonth(date));

  return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (__, day) => addDays(first, week * 7 + day)));
};

/** The days a view shows. A month view covers its whole six-week grid. */
export const rangeFor = (view: CalendarView, anchor: Date): TimeRange => {
  switch (view) {
    case 'month': {
      const from = startOfWeek(startOfMonth(anchor));

      return { from, to: addDays(from, 42) };
    }
    case 'week': {
      const from = startOfWeek(anchor);

      return { from, to: addDays(from, 7) };
    }
    case 'day': {
      const from = startOfDay(anchor);

      return { from, to: addDays(from, 1) };
    }
    case 'hour': {
      const from = startOfHour(anchor);

      return { from, to: new Date(from.getTime() + 60 * MINUTE_MS) };
    }
  }
};

/** The next or previous month, week, day or hour. A month step lands on the 1st. */
export const shift = (view: CalendarView, anchor: Date, step: 1 | -1): Date => {
  switch (view) {
    case 'month':
      return new Date(anchor.getFullYear(), anchor.getMonth() + step, 1);
    case 'week':
      return addDays(anchor, 7 * step);
    case 'day':
      return addDays(anchor, step);
    case 'hour':
      return new Date(startOfHour(anchor).getTime() + step * 60 * MINUTE_MS);
  }
};

export const formatTime = (date: Date): string => date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const formatDate = (date: Date, options: Intl.DateTimeFormatOptions): string => date.toLocaleDateString([], options);

/** "December 2026", "Dec 28 to Jan 3", "Wednesday, Dec 30", "Wed, Dec 30, 8 PM". */
export const periodLabel = (view: CalendarView, anchor: Date): string => {
  switch (view) {
    case 'month':
      return formatDate(anchor, { month: 'long', year: 'numeric' });
    case 'week': {
      const from = startOfWeek(anchor);

      return `${formatDate(from, { month: 'short', day: 'numeric' })} to ${formatDate(addDays(from, 6), { month: 'short', day: 'numeric' })}`;
    }
    case 'day':
      return formatDate(anchor, { weekday: 'long', month: 'short', day: 'numeric' });
    case 'hour':
      return `${formatDate(anchor, { weekday: 'short', month: 'short', day: 'numeric' })}, ${startOfHour(anchor).toLocaleTimeString([], { hour: 'numeric' })}`;
  }
};

/** 1230 → "8:30 PM", 1200 → "8 PM", in the device's clock style. */
export const minutesLabel = (minutes: number): string => {
  const date = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);

  return minutes % 60 === 0
    ? date.toLocaleTimeString([], { hour: 'numeric' })
    : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

type Timed = { startsAt: string; endsAt: string };

export type PlacedEvent<T extends Timed> = {
  event: T;
  /** Minutes after the start of the window. */
  top: number;
  /** Minutes long, at least `minimum`. */
  height: number;
  column: number;
  columns: number;
};

/** Events that overlap the window, cut to it. */
export const eventsIn = <T extends Timed>(events: T[], from: Date, to: Date): T[] =>
  events.filter((event) => Date.parse(event.startsAt) < to.getTime() && Date.parse(event.endsAt) > from.getTime());

/**
 * Where each event sits in a time column: how far down, how tall, and which of the side-by-side
 * columns when events overlap. Events that touch each other share a column row group.
 */
export const layoutWindow = <T extends Timed>(events: T[], from: Date, to: Date, minimum = 15): PlacedEvent<T>[] => {
  const start = from.getTime();
  const length = (to.getTime() - start) / MINUTE_MS;
  const sorted = eventsIn(events, from, to)
    .map((event) => {
      const top = Math.max(0, (Date.parse(event.startsAt) - start) / MINUTE_MS);
      const bottom = Math.min(length, (Date.parse(event.endsAt) - start) / MINUTE_MS);

      return { event, top, height: Math.max(minimum, bottom - top) };
    })
    .sort((a, b) => a.top - b.top || b.height - a.height);
  const placed: PlacedEvent<T>[] = [];
  let group: PlacedEvent<T>[] = [];
  let groupEnd = -1;

  const close = (): void => {
    const columns = Math.max(1, ...group.map((entry) => entry.column + 1));

    group.forEach((entry) => {
      entry.columns = columns;
    });
    group = [];
  };

  for (const entry of sorted) {
    if (entry.top >= groupEnd) {
      close();
    }

    const taken = new Set(group.filter((other) => other.top + other.height > entry.top).map((other) => other.column));
    let column = 0;

    while (taken.has(column)) {
      column += 1;
    }

    const next = { ...entry, column, columns: 1 };

    group.push(next);
    placed.push(next);
    groupEnd = Math.max(groupEnd, entry.top + entry.height);
  }

  close();

  return placed;
};
