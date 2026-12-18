import { SHEET_TOP_GAP, sheetHeightLimit } from '../sheet-snaps';

describe('sheetHeightLimit', () => {
  it('uses the tallest snap point of a fixed sheet', () => {
    expect(sheetHeightLimit(800, 40, [0.88])).toBeCloseTo(704);
    expect(sheetHeightLimit(800, 40, [0.6, 0.92])).toBeCloseTo(736);
  });

  it('never goes past the full screen', () => {
    expect(sheetHeightLimit(800, 40, [1.2])).toBe(800);
  });

  it('keeps a content-sized sheet below the top inset', () => {
    expect(sheetHeightLimit(800, 40)).toBe(800 - 40 - SHEET_TOP_GAP);
    expect(sheetHeightLimit(10, 40)).toBe(0);
  });
});
