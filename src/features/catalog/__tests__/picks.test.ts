import { joinItemIds, splitItemIds, titlesLabel } from '@/features/catalog/picks';

describe('item id params', () => {
  it('joins ids and splits them back, without blanks or repeats', () => {
    expect(splitItemIds(joinItemIds(['tmm_1', 'mba_2']))).toEqual(['tmm_1', 'mba_2']);
    expect(splitItemIds('tmm_1')).toEqual(['tmm_1']);
    expect(splitItemIds('tmm_1,,tmm_1, mbt_3')).toEqual(['tmm_1', 'mbt_3']);
    expect(splitItemIds(undefined)).toEqual([]);
    expect(splitItemIds(['tmm_1', 'tmm_2'])).toEqual(['tmm_1', 'tmm_2']);
  });

  it('names one title, or counts several', () => {
    expect(titlesLabel([{ title: 'Dune' }])).toBe('Dune');
    expect(titlesLabel([{ title: 'Dune' }, { title: 'Heat' }])).toBe('2 titles');
  });
});
