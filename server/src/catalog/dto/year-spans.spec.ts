import { parseYearSpan } from './year-spans.js';

describe('parseYearSpan', () => {
  it('reads an exact year, a range and ranges open at one end', () => {
    expect(parseYearSpan('1994')).toEqual({ from: 1994, to: 1994 });
    expect(parseYearSpan('1990-1999')).toEqual({ from: 1990, to: 1999 });
    expect(parseYearSpan('-1979')).toEqual({ to: 1979 });
    expect(parseYearSpan('2020-')).toEqual({ from: 2020 });
  });

  it('refuses malformed, open and out-of-bounds values', () => {
    expect(parseYearSpan('-')).toBeNull();
    expect(parseYearSpan('90s')).toBeNull();
    expect(parseYearSpan('1200-1300')).toBeNull();
    expect(parseYearSpan('1990-2999')).toBeNull();
    expect(parseYearSpan('1990 - 1999')).toBeNull();
  });
});
