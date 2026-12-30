import { fillSeries, freeIntervals, mergeIntervals, slotWindows, type QueuedEpisode } from './fill-slots.js';

const H = 60 * 60_000;
const M = 60_000;
const at = (day: number, hour: number, minute = 0): number => Date.UTC(2026, 11, day, hour, minute);
const episodes = (count: number, minutes = 50, season = 1): QueuedEpisode[] =>
  Array.from({ length: count }, (_, index) => ({ season, episode: index + 1, title: `Episode ${index + 1}`, minutes }));

describe('watch time windows', () => {
  // Wednesday Dec 30 2026, in UTC to keep the sums plain.
  it('lists each weekly watch time as instants, the current one cut at now', () => {
    const slots = [
      { day: 3, start: 20 * 60, end: 23 * 60 },
      { day: 4, start: 20 * 60, end: 22 * 60 },
    ];

    expect(slotWindows(slots, 'UTC', at(30, 21), at(31, 23, 59))).toEqual([
      { start: at(30, 21), end: at(30, 23) },
      { start: at(31, 20), end: at(31, 22) },
    ]);
  });

  it('keeps the free parts around busy blocks', () => {
    expect(
      freeIntervals(
        [{ start: at(30, 20), end: at(30, 23) }],
        [
          { start: at(30, 21), end: at(30, 21, 30) },
          { start: at(30, 21, 15), end: at(30, 22) },
        ],
      ),
    ).toEqual([
      { start: at(30, 20), end: at(30, 21) },
      { start: at(30, 22), end: at(30, 23) },
    ]);
    expect(
      mergeIntervals([
        { start: 5, end: 9 },
        { start: 1, end: 5 },
      ]),
    ).toEqual([{ start: 1, end: 9 }]);
  });
});

describe('fillSeries', () => {
  it('puts episodes back to back, only where they fit whole, and stops at the daily limit', () => {
    const placed = fillSeries(
      [
        { start: at(30, 20, 2), end: at(30, 22) },
        { start: at(31, 20), end: at(31, 23) },
      ],
      [{ planId: 'p', perDay: 2, episodes: episodes(5) }],
      'UTC',
    );

    expect(placed.map((entry) => [entry.episode, new Date(entry.start).toISOString()])).toEqual([
      [1, '2026-12-30T20:05:00.000Z'],
      [2, '2026-12-30T20:55:00.000Z'],
      [3, '2026-12-31T20:00:00.000Z'],
      [4, '2026-12-31T20:50:00.000Z'],
    ]);
    expect(placed[0].end - placed[0].start).toBe(50 * M);
  });

  it('takes turns between series and counts episodes already fixed on a day', () => {
    const placed = fillSeries(
      [{ start: at(30, 18), end: at(30, 18) + 4 * H }],
      [
        { planId: 'a', perDay: 2, episodes: episodes(3, 30), fixedPerDay: { '2026-12-30': 1 } },
        { planId: 'b', perDay: 2, episodes: episodes(3, 60) },
      ],
      'UTC',
    );

    expect(placed.map((entry) => `${entry.planId}${entry.episode}`)).toEqual(['a1', 'b1', 'b2']);
  });

  it('skips a long episode that does not fit and leaves the time free', () => {
    expect(
      fillSeries(
        [{ start: at(30, 20), end: at(30, 20, 40) }],
        [{ planId: 'p', perDay: 3, episodes: episodes(2) }],
        'UTC',
      ),
    ).toEqual([]);
  });
});
