import type { CatalogItem } from './catalog-item.js';
import { dedupeItems } from './dedupe.js';

const item = (overrides: Partial<CatalogItem>): CatalogItem => ({
  id: 'ita_1',
  kind: 'album',
  title: 'Made in Lagos',
  creator: 'Wizkid',
  year: 2020,
  genres: [],
  detail: '14 tracks',
  source: 'itunes',
  ...overrides,
});

describe('dedupeItems', () => {
  it('drops a result listed twice under the same id', () => {
    const results = dedupeItems([
      item({}),
      item({ title: 'Made in Lagos (Deluxe)' }),
      item({ id: 'ita_2', title: 'Ghetto Love' }),
    ]);

    expect(results.map((each) => each.id)).toEqual(['ita_1', 'ita_2']);
  });

  it('drops another edition of the same title, keeping the first', () => {
    const results = dedupeItems([item({}), item({ id: 'ita_9', title: 'MADE IN LAGOS', creator: 'wizkid' })]);

    expect(results).toEqual([item({})]);
  });

  it('keeps the same title when the kind, creator or year differs', () => {
    const results = dedupeItems([
      item({}),
      item({ id: 'itt_1', kind: 'track' }),
      item({ id: 'ita_3', creator: 'Someone Else' }),
      item({ id: 'ita_4', year: 2021 }),
    ]);

    expect(results).toHaveLength(4);
  });
});
