import { moreTitles, subscribeButtonLabel, subscriptionLabel, targetName, timeAgo } from '@/features/updates/updates';

describe('updates', () => {
  it('says how long ago something happened', () => {
    const now = Date.parse('2026-12-30T12:00:00Z');

    expect(timeAgo('2026-12-30T11:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-12-30T11:55:00Z', now)).toBe('5 min ago');
    expect(timeAgo('2026-12-30T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-12-28T12:00:00Z', now)).toBe('2 d ago');
  });

  it('names a library by its owner, and playlists and groups by their own name', () => {
    expect(targetName('library', 'Ada')).toBe('Ada’s library');
    expect(targetName('playlist', 'Friday Movies')).toBe('Friday Movies');
  });

  it('labels the subscribe button and its Undo', () => {
    expect(subscribeButtonLabel('group', false)).toBe('Subscribe to updates from this group');
    expect(subscribeButtonLabel('playlist', true)).toBe('Unsubscribe from this playlist');
    expect(subscriptionLabel('library', true, 'Ada')).toEqual({
      done: 'Subscribed to updates',
      failed: 'Couldn’t subscribe',
      body: 'Ada’s library',
    });
    expect(subscriptionLabel('playlist', false, 'Weekend').done).toBe('Unsubscribed');
  });

  it('counts the titles past the covers shown', () => {
    expect(moreTitles({ items: [], count: 1 })).toBe(0);
    expect(moreTitles({ items: new Array(6).fill(null), count: 9 })).toBe(3);
  });
});
