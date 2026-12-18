import { forgetItemsForTests, recallItems, rememberItems } from '@/api/item-memory';
import type { MediaItem } from '@/types';

const item = (id: string): MediaItem => ({
  id,
  kind: 'movie',
  title: `Title ${id}`,
  creator: 'Someone',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
});

afterEach(forgetItemsForTests);

describe('item memory', () => {
  it('recalls remembered titles in the order asked and skips unknown ids', () => {
    rememberItems([item('tmm_1'), item('tmm_2')]);

    expect(recallItems(['tmm_2', 'tmm_9', 'tmm_1']).map((entry) => entry.id)).toEqual(['tmm_2', 'tmm_1']);
  });

  it('keeps the newest copy of a title', () => {
    rememberItems([item('tmm_1')]);
    rememberItems([{ ...item('tmm_1'), title: 'Updated' }]);

    expect(recallItems(['tmm_1'])[0]?.title).toBe('Updated');
  });
});
