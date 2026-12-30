import { storyText, type StoryWords } from './update-story.js';

const words = (overrides: Partial<StoryWords>): StoryWords => ({
  kind: 'titles-added',
  actorName: 'Ada Lovelace',
  targetName: 'Friday Movies',
  titles: [{ title: 'Dune', kind: 'movie', rating: null }],
  count: 1,
  ...overrides,
});

describe('storyText', () => {
  it('names one, two or more titles', () => {
    expect(storyText(words({}))).toBe('Ada added Dune to Friday Movies');
    expect(
      storyText(
        words({
          titles: [
            { title: 'Dune', kind: 'movie', rating: null },
            { title: 'Arrival', kind: 'movie', rating: null },
          ],
          count: 2,
        }),
      ),
    ).toBe('Ada added Dune and Arrival to Friday Movies');
    expect(storyText(words({ count: 4 }))).toBe('Ada added Dune and 3 more to Friday Movies');
  });

  it('says watching or listening by the kind of title', () => {
    expect(storyText(words({ kind: 'started' }))).toBe('Ada started watching Dune');
    expect(
      storyText(words({ kind: 'started', titles: [{ title: 'Made in Lagos', kind: 'album', rating: null }] })),
    ).toBe('Ada started listening to Made in Lagos');
  });

  it('gives the stars for one rating, and none for several', () => {
    expect(storyText(words({ kind: 'rated', titles: [{ title: 'Dune', kind: 'movie', rating: 1 }] }))).toBe(
      'Ada rated Dune 1 star',
    );
    expect(storyText(words({ kind: 'rated', count: 3 }))).toBe('Ada rated Dune and 2 more');
  });

  it('reads joins, playlists started in a group and other changes', () => {
    expect(storyText(words({ kind: 'joined', titles: [], count: 1 }))).toBe('Ada joined Friday Movies');
    expect(storyText(words({ kind: 'playlist-added', targetName: 'Film Club', subjectTitle: 'Horror Night' }))).toBe(
      'Ada started Horror Night in Film Club',
    );
    expect(storyText(words({ kind: 'titles-removed' }))).toBe('Ada took Dune out of Friday Movies');
    expect(storyText(words({ kind: 'on-repeat' }))).toBe('Ada has Dune on repeat');
    expect(storyText(words({ kind: 'added' }))).toBe('Ada added Dune to their library');
  });
});
