import { addDays, layoutWindow, monthGrid, periodLabel, rangeFor, shift, startOfWeek } from '../calendar';

const event = (id: string, from: [number, number], to: [number, number]) => ({
  id,
  startsAt: new Date(2026, 11, 30, from[0], from[1]).toISOString(),
  endsAt: new Date(2026, 11, 30, to[0], to[1]).toISOString(),
});

describe('calendar ranges', () => {
  const wednesday = new Date(2026, 11, 30, 20, 40);

  it('covers a whole six-week grid for a month and starts weeks on Monday', () => {
    const grid = monthGrid(wednesday);

    expect(grid).toHaveLength(6);
    expect(grid[0][0]).toEqual(new Date(2026, 10, 30));
    expect(grid[0][0].getDay()).toBe(1);
    expect(rangeFor('month', wednesday)).toEqual({ from: new Date(2026, 10, 30), to: new Date(2027, 0, 11) });
    expect(startOfWeek(wednesday)).toEqual(new Date(2026, 11, 28));
  });

  it('covers one week, day or hour, and steps by it', () => {
    expect(rangeFor('week', wednesday)).toEqual({ from: new Date(2026, 11, 28), to: new Date(2027, 0, 4) });
    expect(rangeFor('day', wednesday)).toEqual({ from: new Date(2026, 11, 30), to: new Date(2026, 11, 31) });
    expect(rangeFor('hour', wednesday)).toEqual({ from: new Date(2026, 11, 30, 20), to: new Date(2026, 11, 30, 21) });
    expect(shift('month', wednesday, 1)).toEqual(new Date(2027, 0, 1));
    expect(shift('week', wednesday, -1)).toEqual(addDays(wednesday, -7));
    expect(shift('hour', wednesday, 1)).toEqual(new Date(2026, 11, 30, 21));
  });

  it('names the period shown', () => {
    expect(periodLabel('week', wednesday)).toMatch(/Dec 28 to Jan 3/);
    expect(periodLabel('month', wednesday)).toMatch(/December 2026/);
  });
});

describe('layoutWindow', () => {
  it('puts overlapping events side by side and lone ones full width, cut to the window', () => {
    const placed = layoutWindow(
      [event('a', [20, 0], [21, 0]), event('b', [20, 30], [21, 30]), event('c', [22, 0], [22, 50]), event('d', [23, 30], [23, 59])],
      new Date(2026, 11, 30, 20),
      new Date(2026, 11, 30, 23, 45),
    );

    expect(placed.map((entry) => [entry.event.id, entry.top, entry.height, entry.column, entry.columns])).toEqual([
      ['a', 0, 60, 0, 2],
      ['b', 30, 60, 1, 2],
      ['c', 120, 50, 0, 1],
      ['d', 210, 15, 0, 1],
    ]);
  });
});
