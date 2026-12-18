import { moveItem, rankLabel } from '../move-item';

describe('moveItem', () => {
  const ids = ['a', 'b', 'c', 'd'];

  it('moves a title up one rank', () => {
    expect(moveItem(ids, 2, 1)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('moves a title down one rank', () => {
    expect(moveItem(ids, 0, 1)).toEqual(['b', 'a', 'c', 'd']);
  });

  it('moves a title to the top', () => {
    expect(moveItem(ids, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
  });

  it('leaves the order alone for moves past either end', () => {
    expect(moveItem(ids, 0, -1)).toEqual(ids);
    expect(moveItem(ids, 3, 4)).toEqual(ids);
  });
});

describe('rankLabel', () => {
  it('counts from one', () => {
    expect(rankLabel(0)).toBe('#1');
    expect(rankLabel(9)).toBe('#10');
  });
});
