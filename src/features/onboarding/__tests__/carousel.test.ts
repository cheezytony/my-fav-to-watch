import { pageForOffset } from '../carousel';

describe('pageForOffset', () => {
  it('rounds to the nearest page', () => {
    expect(pageForOffset(0, 400, 3)).toBe(0);
    expect(pageForOffset(199, 400, 3)).toBe(0);
    expect(pageForOffset(201, 400, 3)).toBe(1);
    expect(pageForOffset(800, 400, 3)).toBe(2);
  });

  it('stays in range when the pager bounces past either end', () => {
    expect(pageForOffset(-60, 400, 3)).toBe(0);
    expect(pageForOffset(1100, 400, 3)).toBe(2);
  });

  it('falls back to the first page before the pager is measured', () => {
    expect(pageForOffset(120, 0, 3)).toBe(0);
    expect(pageForOffset(120, 400, 0)).toBe(0);
  });
});
