import { formatRuntime, formatTrackLength, normalize, plural, titleCase, yearOf } from './text.js';

describe('text helpers', () => {
  it('normalizes accents, case and punctuation', () => {
    expect(normalize('  Amélie: Le Fabuleux!  ')).toBe('amelie le fabuleux');
  });

  it('reads a year from a partial date', () => {
    expect(yearOf('2018-07-13')).toBe(2018);
    expect(yearOf('1977')).toBe(1977);
    expect(yearOf('')).toBeNull();
    expect(yearOf(undefined)).toBeNull();
  });

  it('formats runtimes and track lengths', () => {
    expect(formatRuntime(147)).toBe('2h 27m');
    expect(formatRuntime(45)).toBe('45m');
    expect(formatRuntime(0)).toBe('');
    expect(formatTrackLength(248_000)).toBe('4:08');
    expect(formatTrackLength(null)).toBe('');
  });

  it('pluralizes and title-cases', () => {
    expect(plural(1, 'season')).toBe('1 season');
    expect(plural(3, 'track')).toBe('3 tracks');
    expect(titleCase('hip hop')).toBe('Hip Hop');
  });
});
