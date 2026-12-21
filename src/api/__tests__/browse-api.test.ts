import { toArtistPage, toCredit, toPersonPage, toTitleDetails } from '../browse-api';

const MBID = '1fd51a8e-8b2a-4b31-a4c5-111122223333';

const film = { id: 'tmm_27205', kind: 'movie', title: 'Inception', creator: 'Christopher Nolan', year: 2010, genres: ['Action'], detail: '2h 28m' };
const album = { id: `mba_${MBID}`, kind: 'album', title: 'Made in Lagos', creator: 'Wizkid', year: 2020, genres: [], detail: '' };
const track = { id: `mbt_${MBID}`, kind: 'track', title: 'Essence', creator: 'Wizkid feat. Tems', year: 2020, genres: [], detail: '4:08' };

describe('toCredit', () => {
  it('keeps people and artists whose ids open a page', () => {
    expect(toCredit({ id: 'tmp_6193', name: 'Leonardo DiCaprio', role: 'cast', character: 'Dom Cobb' })).toEqual({
      id: 'tmp_6193',
      name: 'Leonardo DiCaprio',
      role: 'cast',
      character: 'Dom Cobb',
    });
    expect(toCredit({ id: `mbr_${MBID}`, name: 'Wizkid', role: 'artist' })).toEqual({ id: `mbr_${MBID}`, name: 'Wizkid', role: 'artist' });
    expect(toCredit({ id: 'itr_464296', name: 'Wizkid', role: 'artist' })).not.toBeNull();
  });

  it('drops credits with an unknown id, role or no name', () => {
    expect(toCredit({ id: 'tmm_1', name: 'A film', role: 'cast' })).toBeNull();
    expect(toCredit({ id: 'tmp_1', name: 'Someone', role: 'producer' })).toBeNull();
    expect(toCredit({ id: 'tmp_1', name: '  ', role: 'cast' })).toBeNull();
    expect(toCredit('tmp_1')).toBeNull();
  });
});

describe('toTitleDetails', () => {
  it('reads a film with its people and drops the ones it can’t use', () => {
    const details = toTitleDetails({
      item: film,
      people: [
        { id: 'tmp_525', name: 'Christopher Nolan', role: 'director' },
        { id: 'javascript:1', name: 'Bad', role: 'cast' },
      ],
      tracks: [track],
    });

    expect(details?.item).toEqual(expect.objectContaining({ id: 'tmm_27205', title: 'Inception' }));
    expect(details?.people).toEqual([{ id: 'tmp_525', name: 'Christopher Nolan', role: 'director' }]);
    // Only albums have tracklists.
    expect(details?.tracks).toEqual([]);
  });

  it('reads an album’s tracklist, keeping tracks only', () => {
    const details = toTitleDetails({ item: album, people: [], tracks: [track, film, track] });

    expect(details?.tracks.map((each) => each.id)).toEqual([`mbt_${MBID}`]);
  });

  it('reads the album a track is on, only with an album id', () => {
    expect(toTitleDetails({ item: track, people: [], album: { id: `mba_${MBID}`, title: 'Made in Lagos' } })?.album).toEqual({
      id: `mba_${MBID}`,
      title: 'Made in Lagos',
    });
    expect(toTitleDetails({ item: track, people: [], album: { id: 'tmm_1', title: 'Nope' } })?.album).toBeUndefined();
  });

  it('is null without a usable title', () => {
    expect(toTitleDetails({ item: { id: 'x' }, people: [] })).toBeNull();
    expect(toTitleDetails(null)).toBeNull();
  });
});

describe('toPersonPage', () => {
  it('reads a person with their acting and crew credits, keeping only films and shows', () => {
    const page = toPersonPage({
      person: { id: 'tmp_6193', name: 'Leonardo DiCaprio', department: 'Acting', imageUrl: 'https://image.tmdb.org/t/p/w342/leo.jpg', born: 1974 },
      acting: [
        { item: film, role: 'as Dom Cobb', popularity: 80 },
        { item: album, role: 'as Nobody', popularity: 90 },
        { item: film, role: 'again', popularity: 1 },
      ],
      crew: [{ item: { ...film, id: 'tmm_64690', title: 'The Revenant' }, role: 'Producer', popularity: 'high' }],
    });

    expect(page?.person).toEqual({
      id: 'tmp_6193',
      name: 'Leonardo DiCaprio',
      department: 'Acting',
      imageUrl: 'https://image.tmdb.org/t/p/w342/leo.jpg',
      born: 1974,
    });
    expect(page?.acting.map((credit) => [credit.item.id, credit.role])).toEqual([['tmm_27205', 'as Dom Cobb']]);
    expect(page?.crew).toEqual([expect.objectContaining({ role: 'Producer', popularity: 0 })]);
  });

  it('drops a photo from a host the app doesn’t use', () => {
    expect(toPersonPage({ person: { id: 'tmp_1', name: 'A', imageUrl: 'https://evil.example/a.jpg' } })?.person.imageUrl).toBeUndefined();
  });

  it('is null without a person id and name', () => {
    expect(toPersonPage({ person: { id: 'mbr_x', name: 'A' } })).toBeNull();
  });
});

describe('toArtistPage', () => {
  it('reads an artist and their releases by type', () => {
    const picture = 'https://e-cdns-images.dzcdn.net/images/artist/0123456789abcdef0123456789abcdef/250x250-000000-80-0-0.jpg';
    const page = toArtistPage({
      artist: { id: `mbr_${MBID}`, name: 'Wizkid', type: 'Person', country: 'NG', since: 2009, genres: ['Afrobeats'], imageUrl: picture },
      albums: [album, track],
      eps: [],
      singles: [{ ...album, id: 'ita_1', title: 'Essence' }],
    });

    expect(page?.artist).toEqual({ id: `mbr_${MBID}`, name: 'Wizkid', type: 'Person', country: 'NG', since: 2009, genres: ['Afrobeats'], imageUrl: picture });
    expect(page?.albums.map((each) => each.id)).toEqual([`mba_${MBID}`]);
    expect(page?.eps).toEqual([]);
    expect(page?.singles.map((each) => each.title)).toEqual(['Essence']);
  });

  it('is null for an id that is not an artist id', () => {
    expect(toArtistPage({ artist: { id: 'tmp_1', name: 'Someone' } })).toBeNull();
  });
});
