import type { Credit, PersonCredit } from '@/api/browse-api';
import type { MediaItem } from '@/types';
import { creditRoute, titleRoute } from '../browse-routes';
import { creditCaption, groupCredits, initials, peopleHeading, sortPersonCredits } from '../credits';

const item = (id: string, year: number): MediaItem => ({
  id,
  kind: 'movie',
  title: id,
  creator: '',
  year,
  genres: [],
  palette: ['#000000', '#ffffff'],
  motif: 0,
  detail: '',
});

const credit = (id: string, year: number, popularity: number): PersonCredit => ({ item: item(id, year), role: '', popularity });

describe('sortPersonCredits', () => {
  const credits = [credit('old-hit', 1997, 90), credit('new', 2023, 10), credit('mid', 2010, 80), credit('mid-quiet', 2010, 5)];

  it('puts the most popular first', () => {
    expect(sortPersonCredits(credits, 'popular').map((each) => each.item.id)).toEqual(['old-hit', 'mid', 'new', 'mid-quiet']);
  });

  it('puts the newest first, with popularity breaking ties within a year', () => {
    expect(sortPersonCredits(credits, 'newest').map((each) => each.item.id)).toEqual(['new', 'mid', 'mid-quiet', 'old-hit']);
  });

  it('leaves the list it was given alone', () => {
    sortPersonCredits(credits, 'newest');

    expect(credits[0].item.id).toBe('old-hit');
  });
});

describe('groupCredits', () => {
  const people: Credit[] = [
    { id: 'tmp_2', name: 'Lead', role: 'cast', character: 'Hero' },
    { id: 'tmp_1', name: 'Director', role: 'director' },
    { id: 'tmp_3', name: 'Second', role: 'cast' },
  ];

  it('reads like a credit roll: directors, creators, artists, then cast', () => {
    expect(groupCredits(people)).toEqual([
      { title: 'Directed by', credits: [people[1]] },
      { title: 'Cast', credits: [people[0], people[2]] },
    ]);
  });

  it('says Artist for one and Artists for more', () => {
    expect(groupCredits([{ id: 'itr_1', name: 'Wizkid', role: 'artist' }])[0].title).toBe('Artist');
    expect(
      groupCredits([
        { id: 'itr_1', name: 'Wizkid', role: 'artist' },
        { id: 'itr_2', name: 'Tems', role: 'artist' },
      ])[0].title,
    ).toBe('Artists');
  });
});

describe('credit labels', () => {
  it('shows who someone played, or their job', () => {
    expect(creditCaption({ id: 'tmp_1', name: 'A', role: 'cast', character: 'Dom Cobb' })).toBe('as Dom Cobb');
    expect(creditCaption({ id: 'tmp_1', name: 'A', role: 'cast' })).toBe('Cast');
    expect(creditCaption({ id: 'tmp_1', name: 'A', role: 'director' })).toBe('Director');
    expect(creditCaption({ id: 'itr_1', name: 'A', role: 'artist' })).toBe('Artist');
  });

  it('heads music credits as artists', () => {
    expect(peopleHeading('track')).toBe('Artists');
    expect(peopleHeading('show')).toBe('Cast & crew');
  });

  it('makes initials from the first two words', () => {
    expect(initials('Leonardo Wilhelm DiCaprio')).toBe('LW');
    expect(initials('wizkid')).toBe('W');
  });
});

describe('browse routes', () => {
  it('opens people on a person page and artists on an artist page with their name', () => {
    expect(creditRoute({ id: 'tmp_6193', name: 'Leonardo DiCaprio' })).toEqual({ pathname: '/person/[id]', params: { id: 'tmp_6193' } });
    expect(creditRoute({ id: 'itr_464296', name: 'Wizkid' })).toEqual({ pathname: '/artist/[id]', params: { id: 'itr_464296', name: 'Wizkid' } });
  });

  it('opens a title with its name and artist for the music fallback', () => {
    expect(titleRoute({ id: 'mba_x', title: 'Made in Lagos', creator: 'Wizkid' })).toEqual({
      pathname: '/title/[id]',
      params: { id: 'mba_x', title: 'Made in Lagos', creator: 'Wizkid' },
    });
    expect(titleRoute({ id: 'tmm_1', title: 'A', creator: '' }).params).toEqual({ id: 'tmm_1', title: 'A' });
  });
});
