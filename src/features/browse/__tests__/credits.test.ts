import type { Credit } from '@/api/browse-api';
import { creditRoute, titleRoute } from '../browse-routes';
import { bylineParts, creditCaption, groupCredits, initials, peopleHeading } from '../credits';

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

describe('bylineParts', () => {
  const wizkid: Credit = { id: 'mbr_1', name: 'Wizkid', role: 'artist' };
  const burna: Credit = { id: 'mbr_2', name: 'Burna Boy', role: 'artist' };
  const tems: Credit = { id: 'itr_3', name: 'Tems', role: 'artist' };

  it('gives each credited artist in the line their own piece, keeping the words between', () => {
    expect(bylineParts('Wizkid feat. Burna Boy & Tems', [wizkid, burna, tems])).toEqual([
      { text: 'Wizkid', credit: wizkid },
      { text: ' feat. ' },
      { text: 'Burna Boy', credit: burna },
      { text: ' & ' },
      { text: 'Tems', credit: tems },
    ]);
  });

  it('matches names whatever their case, and keeps the line as written', () => {
    expect(bylineParts('WizKid', [wizkid])).toEqual([{ text: 'WizKid', credit: wizkid }]);
  });

  it('adds artists the line leaves out after feat.', () => {
    expect(bylineParts('Wizkid', [wizkid, burna, tems])).toEqual([
      { text: 'Wizkid', credit: wizkid },
      { text: ' feat. ' },
      { text: 'Burna Boy', credit: burna },
      { text: ' & ' },
      { text: 'Tems', credit: tems },
    ]);
  });

  it('joins a left-out artist to a line that already features someone', () => {
    expect(bylineParts('Wizkid feat. Tems', [wizkid, tems, burna]).map((part) => part.text).join('')).toBe(
      'Wizkid feat. Tems & Burna Boy',
    );
  });

  it('prefers the longer name where two overlap, and ignores anyone who is not an artist', () => {
    const burnaOnly: Credit = { id: 'mbr_4', name: 'Burna', role: 'artist' };
    const director: Credit = { id: 'tmp_5', name: 'Wizkid', role: 'director' };

    expect(bylineParts('Burna Boy & Burna', [burnaOnly, burna, director])).toEqual([
      { text: 'Burna Boy', credit: burna },
      { text: ' & ' },
      { text: 'Burna', credit: burnaOnly },
    ]);
    expect(bylineParts('Someone', [director])).toEqual([{ text: 'Someone' }]);
  });
});
