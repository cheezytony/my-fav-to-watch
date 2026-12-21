import { clampTravel, landingIndex, landingTravel, type Slot } from '../sortable-math';

/** Four rows of 60, one under the other. */
const rows: Slot[] = [0, 60, 120, 180].map((y) => ({ y, height: 60 }));

describe('sortable list maths', () => {
  it('lands a row in the place its middle is over', () => {
    expect(landingIndex(rows, 0, 0)).toBe(0);
    expect(landingIndex(rows, 0, 29)).toBe(0);
    expect(landingIndex(rows, 0, 31)).toBe(1);
    expect(landingIndex(rows, 0, 125)).toBe(2);
    expect(landingIndex(rows, 3, -95)).toBe(1);
    expect(landingIndex(rows, 3, -170)).toBe(0);
  });

  it('keeps a dragged row inside the list', () => {
    expect(clampTravel(rows, 1, -500)).toBe(-60);
    expect(clampTravel(rows, 1, 500)).toBe(120);
    expect(landingIndex(rows, 1, 9999)).toBe(3);
  });

  it('glides a row exactly into its landing place, rows of any height', () => {
    const mixed: Slot[] = [
      { y: 0, height: 50 },
      { y: 50, height: 80 },
      { y: 130, height: 60 },
    ];

    expect(landingTravel(mixed, 0, 2)).toBe(140);
    expect(landingTravel(mixed, 2, 0)).toBe(-130);
    expect(landingTravel(mixed, 1, 1)).toBe(0);
  });
});
