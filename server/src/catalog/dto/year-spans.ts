import { registerDecorator, type ValidationOptions } from 'class-validator';
import type { YearSpan } from '../catalog-filters.js';

export const FILTER_YEARS = { min: 1870, max: 2100 } as const;

/** "1994", "1990-1999", "-1979" (up to 1979) or "2020-" (from 2020). */
const SPAN = /^(?:(\d{4})|(\d{4})?-(\d{4})?)$/;

const inBounds = (year: number | undefined): boolean =>
  year === undefined || (year >= FILTER_YEARS.min && year <= FILTER_YEARS.max);

/** The span a "years" value names, or null when it is malformed, open at both ends or out of bounds. */
export const parseYearSpan = (text: string): YearSpan | null => {
  const match = SPAN.exec(text);

  if (!match) {
    return null;
  }

  const [, exact, fromText, toText] = match;
  const from = Number(exact ?? fromText) || undefined;
  const to = Number(exact ?? toText) || undefined;

  if ((from === undefined && to === undefined) || !inBounds(from) || !inBounds(to)) {
    return null;
  }

  return { ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) };
};

/** Every item is a year span that parseYearSpan accepts. */
export const IsYearSpanList =
  (options?: ValidationOptions) =>
  (target: object, propertyName: string): void => {
    registerDecorator({
      name: 'isYearSpanList',
      target: target.constructor,
      propertyName,
      options: {
        message: `${propertyName} must hold years from ${FILTER_YEARS.min} to ${FILTER_YEARS.max}, such as 1994, 1990-1999, -1979 or 2020-`,
        ...options,
      },
      validator: {
        validate: (value: unknown): boolean =>
          Array.isArray(value) && value.every((item) => typeof item === 'string' && parseYearSpan(item) !== null),
      },
    });
  };
