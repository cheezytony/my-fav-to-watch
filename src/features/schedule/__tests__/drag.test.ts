import { canDrag, columnAt, dayDropStart, dropLabel, dropTarget, gridDropStart, rowAt } from '../drag';

const at = (hour: number, minute = 0, day = 30): Date => new Date(2026, 11, day, hour, minute);

const watch = { startsAt: at(20).toISOString(), endsAt: at(20, 50).toISOString(), status: 'planned' };

describe('drag', () => {
  it('lets only watches still to come be dragged', () => {
    const before = at(19).getTime();

    expect(canDrag(watch, before)).toBe(true);
    expect(canDrag(watch, at(20, 10).getTime())).toBe(false);
    expect(canDrag({ ...watch, status: 'watched' }, before)).toBe(false);
  });

  it('keeps the length, and flags a drop before now or in the same place', () => {
    const target = dropTarget(watch, at(21, 15), at(19).getTime());

    expect(target).toEqual({ startsAt: at(21, 15), endsAt: at(22, 5), past: false, changed: true });
    expect(dropTarget(watch, at(20), at(19).getTime()).changed).toBe(false);
    expect(dropTarget(watch, at(18), at(19).getTime()).past).toBe(true);
  });

  it('snaps a grid drop to the quarter hour, across days, inside the shown hours', () => {
    expect(gridDropStart(at(20), { days: 0, minutes: 50, step: 15 })).toEqual(at(20, 45));
    expect(gridDropStart(at(20), { days: 2, minutes: -130, step: 15 })).toEqual(at(17, 45, 32));
    // A nudge shorter than half a step stays put, even off the quarter hour.
    expect(gridDropStart(at(20, 43), { days: 0, minutes: 6, step: 15 })).toEqual(at(20, 43));
    expect(gridDropStart(at(20), { days: 0, minutes: -600, step: 15, min: 18 * 60 })).toEqual(at(18));
    expect(gridDropStart(at(20), { days: 0, minutes: 600, step: 15 })).toEqual(at(23, 45));
  });

  it('moves a watch in the hour view in five minutes, within the hour', () => {
    expect(gridDropStart(at(20, 10), { days: 0, minutes: 22, step: 5, min: 20 * 60, max: 20 * 60 + 55 })).toEqual(at(20, 30));
    expect(gridDropStart(at(20, 10), { days: 0, minutes: 90, step: 5, min: 20 * 60, max: 20 * 60 + 55 })).toEqual(at(20, 55));
  });

  it('keeps the time of day on another day of the month', () => {
    expect(dayDropStart(at(20, 30), new Date(2027, 0, 4))).toEqual(new Date(2027, 0, 4, 20, 30));
  });

  it('names the drop with its weekday and time', () => {
    expect(dropLabel(at(21, 15))).toMatch(/^Wed 9:15\sPM$/);
  });

  it('finds the day under the pointer', () => {
    expect(columnAt(0, 40, 7, 2)).toBe(0);
    expect(columnAt(43, 40, 7, 2)).toBe(1);
    expect(columnAt(400, 40, 7, 2)).toBeNull();
    expect(columnAt(-1, 40, 7, 2)).toBeNull();
    expect(rowAt(90, [{ y: 20, height: 76 }, { y: 98, height: 76 }])).toBe(0);
    expect(rowAt(120, [{ y: 20, height: 76 }, { y: 98, height: 76 }])).toBe(1);
    expect(rowAt(5, [{ y: 20, height: 76 }])).toBeNull();
  });
});
