import { allPicked, pickEvery, togglePick, unpickEvery } from '@/features/catalog/page-picks';
import type { MediaItem } from '@/types';

const item = (id: string): MediaItem => ({
  id,
  kind: 'album',
  title: `Title ${id}`,
  creator: 'Someone',
  year: 2020,
  genres: [],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '',
});

const ids = (items: readonly MediaItem[]): string[] => items.map((picked) => picked.id);

describe('togglePick', () => {
  it('picks a title, then lets it go', () => {
    const once = togglePick([item('a')], item('b'));

    expect(ids(once)).toEqual(['a', 'b']);
    expect(ids(togglePick(once, item('a')))).toEqual(['b']);
  });

  it('picks nothing more once the most are picked, but still lets one go', () => {
    const full = [item('a'), item('b')];

    expect(ids(togglePick(full, item('c'), 2))).toEqual(['a', 'b']);
    expect(ids(togglePick(full, item('b'), 2))).toEqual(['a']);
  });
});

describe('pickEvery', () => {
  it('adds the titles not picked yet in list order, up to the most', () => {
    expect(ids(pickEvery([item('b')], [item('a'), item('b'), item('c'), item('d')], 3))).toEqual(['b', 'a', 'c']);
  });
});

describe('unpickEvery and allPicked', () => {
  it('lets a list go and says whether a list is all picked', () => {
    const picks = [item('a'), item('b'), item('c')];

    expect(allPicked(picks, [item('a'), item('c')])).toBe(true);
    expect(allPicked(picks, [item('a'), item('d')])).toBe(false);
    expect(allPicked(picks, [])).toBe(false);
    expect(ids(unpickEvery(picks, [item('a'), item('c')]))).toEqual(['b']);
  });
});
