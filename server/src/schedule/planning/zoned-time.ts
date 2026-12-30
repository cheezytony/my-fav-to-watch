/**
 * Wall-clock times in a person's own time zone, worked out with Intl so no time zone data ships
 * with the API. Watch times are kept as minutes after local midnight on a weekday; events are
 * stored as instants.
 */

/** A date and time as a clock in that zone shows it. Weekday 0 is Sunday; minute counts from midnight. */
export type LocalParts = { year: number; month: number; day: number; weekday: number; minute: number };

/** A calendar day, month 1 to 12. */
export type LocalDate = { year: number; month: number; day: number };

export const MINUTE_MS = 60_000;

export const DAY_MINUTES = 24 * 60;

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const formatters = new Map<string, Intl.DateTimeFormat>();

const formatterFor = (timeZone: string): Intl.DateTimeFormat => {
  let formatter = formatters.get(timeZone);

  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
    });
    formatters.set(timeZone, formatter);
  }

  return formatter;
};

/** True for a zone name Intl knows, such as Africa/Lagos or UTC. */
export const isTimeZone = (timeZone: string): boolean => {
  try {
    formatterFor(timeZone);

    return true;
  } catch {
    return false;
  }
};

export const localParts = (instant: Date | number, timeZone: string): LocalParts => {
  const parts = Object.fromEntries(
    formatterFor(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: WEEKDAYS[parts.weekday] ?? 0,
    minute: (Number(parts.hour) % 24) * 60 + Number(parts.minute),
  };
};

/** "2026-12-30": the local day an instant falls on, to count episodes per day. */
export const localDayKey = (instant: Date | number, timeZone: string): string => {
  const { year, month, day } = localParts(instant, timeZone);

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

/** How far the zone's clock is ahead of UTC at that instant, in minutes. */
const offsetAt = (instant: number, timeZone: string): number => {
  const local = localParts(instant, timeZone);
  const asUtc = Date.UTC(local.year, local.month - 1, local.day) + local.minute * MINUTE_MS;

  return Math.round((asUtc - Math.floor(instant / MINUTE_MS) * MINUTE_MS) / MINUTE_MS);
};

/**
 * The instant a clock in that zone shows `minute` past midnight on that day. Around a change of
 * clocks the offset is read twice, so the answer lands on the right side of it; a time the clocks
 * skip moves forward by the size of the jump.
 */
export const zonedToUtc = ({ year, month, day }: LocalDate, minute: number, timeZone: string): number => {
  const guess = Date.UTC(year, month - 1, day) + minute * MINUTE_MS;
  const first = guess - offsetAt(guess, timeZone) * MINUTE_MS;
  const second = guess - offsetAt(first, timeZone) * MINUTE_MS;

  return second;
};

export const addDays = ({ year, month, day }: LocalDate, days: number): LocalDate & { weekday: number } => {
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    weekday: date.getUTCDay(),
  };
};
