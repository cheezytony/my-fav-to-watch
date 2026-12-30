import { suggestedStart } from '../start-time';

describe('suggestedStart', () => {
  // Wednesday Dec 30 2026.
  const slots = [
    { day: 3, start: 20 * 60, end: 23 * 60 },
    { day: 4, start: 20 * 60, end: 23 * 60 },
  ];

  it('takes the start of the next watch time, or the next quarter hour inside one', () => {
    expect(suggestedStart(slots, new Date(2026, 11, 30, 15, 2))).toEqual(new Date(2026, 11, 30, 20, 0));
    expect(suggestedStart(slots, new Date(2026, 11, 30, 21, 2))).toEqual(new Date(2026, 11, 30, 21, 15));
    expect(suggestedStart(slots, new Date(2026, 11, 30, 23, 30))).toEqual(new Date(2026, 11, 31, 20, 0));
  });

  it('falls back to the next quarter hour with no watch times', () => {
    expect(suggestedStart([], new Date(2026, 11, 30, 15, 2))).toEqual(new Date(2026, 11, 30, 15, 15));
  });
});
