import { encodeCursor, MAX_KIND_OFFSET, parseCursor } from './search-cursor.js';

describe('search cursor', () => {
  it('writes each kind with more results in a fixed order', () => {
    expect(encodeCursor({ track: 4, movie: 5, album: 0 })).toBe('m5.a0.t4');
  });

  it('is null when no kind has more', () => {
    expect(encodeCursor({})).toBeNull();
  });

  it('reads back what it wrote', () => {
    expect(parseCursor('m5.a0.t4')).toEqual({ movie: 5, album: 0, track: 4 });
  });

  it('is undefined when there is no cursor, for the first page', () => {
    expect(parseCursor(undefined)).toBeUndefined();
  });

  it.each(['', 'x5', 'm5.m10', `m${MAX_KIND_OFFSET + 1}`, 'm5..s5', 'm-1'])('refuses %p', (text) => {
    expect(parseCursor(text)).toBeNull();
  });
});
