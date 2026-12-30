import { dropLeaver, isCalmChange, mergeWithLeavers, type PresenceEntry, presenceChanges } from '../presence';

const entries = (keys: string[], leaving: string[] = []): PresenceEntry<string>[] =>
  keys.map((key) => ({ key, value: key, leaving: leaving.includes(key) }));

const now = (keys: string[]): { key: string; value: string }[] => keys.map((key) => ({ key, value: key }));

describe('presenceChanges', () => {
  it('counts the keys that came and went', () => {
    expect(presenceChanges(['a', 'b', 'c'], ['b', 'c', 'd', 'e'])).toEqual({ arrived: 2, left: 1 });
  });
});

describe('isCalmChange', () => {
  it('animates small changes and swaps big ones at once', () => {
    expect(isCalmChange({ arrived: 1, left: 1 }, 8)).toBe(true);
    expect(isCalmChange({ arrived: 30, left: 0 }, 8)).toBe(false);
    expect(isCalmChange({ arrived: 0, left: 9 }, 8)).toBe(false);
  });
});

describe('mergeWithLeavers', () => {
  it('keeps a removed row where it was, marked as leaving', () => {
    expect(mergeWithLeavers(entries(['a', 'b', 'c']), now(['a', 'c']), { keepLeavers: true })).toEqual(entries(['a', 'b', 'c'], ['b']));
  });

  it('keeps a removed first row at the top', () => {
    expect(mergeWithLeavers(entries(['a', 'b']), now(['b']), { keepLeavers: true })).toEqual(entries(['a', 'b'], ['a']));
  });

  it('keeps rows still leaving from an earlier pass', () => {
    expect(mergeWithLeavers(entries(['a', 'b', 'c'], ['b']), now(['a']), { keepLeavers: true })).toEqual(entries(['a', 'b', 'c'], ['b', 'c']));
  });

  it('places new rows and leavers together', () => {
    expect(mergeWithLeavers(entries(['a', 'b']), now(['x', 'a']), { keepLeavers: true })).toEqual(entries(['x', 'a', 'b'], ['b']));
  });

  it('brings a leaving row back when it returns', () => {
    expect(mergeWithLeavers(entries(['a', 'b'], ['b']), now(['a', 'b']), { keepLeavers: true })).toEqual(entries(['a', 'b']));
  });

  it('drops leavers when asked', () => {
    expect(mergeWithLeavers(entries(['a', 'b', 'c'], ['c']), now(['a']), { keepLeavers: false })).toEqual(entries(['a']));
  });
});

describe('dropLeaver', () => {
  it('takes out a row that finished leaving and nothing else', () => {
    expect(dropLeaver(entries(['a', 'b'], ['b']), 'b')).toEqual(entries(['a']));
    expect(dropLeaver(entries(['a', 'b']), 'b')).toEqual(entries(['a', 'b']));
  });
});
