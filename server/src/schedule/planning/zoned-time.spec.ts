import { addDays, isTimeZone, localDayKey, localParts, zonedToUtc } from './zoned-time.js';

describe('zoned time', () => {
  it('reads the local clock in a zone', () => {
    // 19:30 UTC is 20:30 in Lagos (UTC+1, no daylight saving).
    expect(localParts(Date.UTC(2026, 11, 30, 19, 30), 'Africa/Lagos')).toEqual({
      year: 2026,
      month: 12,
      day: 30,
      weekday: 3,
      minute: 20 * 60 + 30,
    });
    expect(localDayKey(Date.UTC(2026, 11, 30, 23, 30), 'Africa/Lagos')).toBe('2026-12-31');
  });

  it('turns a local time into the instant, on both sides of a clock change', () => {
    expect(zonedToUtc({ year: 2026, month: 12, day: 30 }, 20 * 60, 'Africa/Lagos')).toBe(Date.UTC(2026, 11, 30, 19));
    // New York: EST (UTC-5) in March before the change, EDT (UTC-4) after it.
    expect(zonedToUtc({ year: 2027, month: 3, day: 13 }, 20 * 60, 'America/New_York')).toBe(Date.UTC(2027, 2, 14, 1));
    expect(zonedToUtc({ year: 2027, month: 3, day: 15 }, 20 * 60, 'America/New_York')).toBe(Date.UTC(2027, 2, 16, 0));
  });

  it('knows real zone names and moves across months', () => {
    expect(isTimeZone('Europe/London')).toBe(true);
    expect(isTimeZone('Mars/Olympus')).toBe(false);
    expect(addDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({ year: 2027, month: 1, day: 1, weekday: 5 });
  });
});
