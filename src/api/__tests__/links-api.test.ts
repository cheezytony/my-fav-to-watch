import { countryName, toMediaLinks } from '../links-api';
import { orderRegions } from '@/features/media/region-order';

describe('toMediaLinks', () => {
  it('keeps https music links and drops anything else', () => {
    const links = toMediaLinks({
      type: 'listen',
      region: 'NG',
      links: [
        { service: 'spotify', label: 'Spotify', url: 'https://open.spotify.com/track/1', exact: true },
        { service: 'deezer', label: 'Deezer', url: 'javascript:alert(1)', exact: true },
        { service: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/results?search_query=x', exact: false },
      ],
    });

    expect(links).toEqual({
      type: 'listen',
      region: 'NG',
      links: [
        { service: 'spotify', label: 'Spotify', url: 'https://open.spotify.com/track/1', exact: true },
        { service: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/results?search_query=x', exact: false },
      ],
    });
  });

  it('reads where to watch, keeping only TMDB logos', () => {
    const links = toMediaLinks({
      type: 'watch',
      region: 'NG',
      regions: ['NG', 'US', 'bad'],
      pageUrl: 'https://www.themoviedb.org/movie/954/watch?locale=NG',
      offers: {
        stream: [
          { id: 8, name: 'Netflix', url: 'https://www.netflix.com/search?q=x', direct: true, logoUrl: 'https://image.tmdb.org/t/p/w92/n.jpg' },
          { id: 9, name: 'Odd', url: 'https://example.com', direct: false, logoUrl: 'https://evil.example/x.png' },
        ],
      },
    });

    expect(links).toEqual({
      type: 'watch',
      region: 'NG',
      regions: ['NG', 'US'],
      pageUrl: 'https://www.themoviedb.org/movie/954/watch?locale=NG',
      offers: {
        stream: [
          { id: 8, name: 'Netflix', url: 'https://www.netflix.com/search?q=x', direct: true, logoUrl: 'https://image.tmdb.org/t/p/w92/n.jpg' },
          { id: 9, name: 'Odd', url: 'https://example.com', direct: false },
        ],
        free: [],
        rent: [],
        buy: [],
      },
    });
  });

  it('refuses an unknown answer', () => {
    expect(toMediaLinks({ type: 'other' })).toBeNull();
  });
});

describe('regions', () => {
  it('names countries', () => {
    expect(countryName('NG')).toBe('Nigeria');
  });

  it('puts the current country first, then the rest by name', () => {
    expect(orderRegions(['US', 'GB', 'NG', 'ZA'], 'NG')).toEqual(['NG', 'ZA', 'GB', 'US']);
  });
});
