import { addSlot, nudgeSlot, slotLabel, tidySlots, weeklyHours } from '../slots';

describe('watch times', () => {
  it('adds 8 to 10 PM to an empty day and a later time after the last one', () => {
    expect(addSlot([], 2)).toEqual([{ day: 2, start: 1200, end: 1320 }]);
    expect(addSlot([{ day: 2, start: 1200, end: 1320 }], 2)).toEqual([
      { day: 2, start: 1200, end: 1320 },
      { day: 2, start: 1350, end: 1440 },
    ]);
    expect(addSlot([{ day: 2, start: 1200, end: 1430 }], 2)).toHaveLength(1);
  });

  it('keeps a watch time at least half an hour and inside the day', () => {
    expect(nudgeSlot({ day: 1, start: 1200, end: 1230 }, 'start', 30)).toEqual({ day: 1, start: 1200, end: 1230 });
    expect(nudgeSlot({ day: 1, start: 1200, end: 1410 }, 'end', 60)).toEqual({ day: 1, start: 1200, end: 1440 });
    expect(nudgeSlot({ day: 1, start: 0, end: 60 }, 'start', -30)).toEqual({ day: 1, start: 0, end: 60 });
  });

  it('joins overlapping times on a day and counts the hours', () => {
    const tidy = tidySlots([
      { day: 0, start: 900, end: 1000 },
      { day: 0, start: 960, end: 1080 },
      { day: 1, start: 1200, end: 1380 },
    ]);

    expect(tidy).toEqual([
      { day: 1, start: 1200, end: 1380 },
      { day: 0, start: 900, end: 1080 },
    ]);
    expect(weeklyHours(tidy)).toBe(6);
    expect(slotLabel({ start: 1200, end: 1440 })).toMatch(/8 PM to midnight/);
  });
});
