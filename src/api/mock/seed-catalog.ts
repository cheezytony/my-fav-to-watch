import type { MediaItem } from '@/types';

type CatalogRow = [MediaItem['kind'], string, string, number, string[], [string, string], string];

const ROWS: CatalogRow[] = [
  ['movie', 'Spirited Away', 'Hayao Miyazaki', 2001, ['Animation', 'Fantasy'], ['#FF8FAB', '#7FD1C7'], '2h 5m'],
  ['movie', 'Past Lives', 'Celine Song', 2023, ['Drama', 'Romance'], ['#FFB86B', '#6C7BFF'], '1h 46m'],
  ['movie', 'Everything Everywhere All at Once', 'Daniels', 2022, ['Sci-fi', 'Comedy'], ['#FF4D2E', '#B49BFF'], '2h 19m'],
  ['movie', 'Amélie', 'Jean-Pierre Jeunet', 2001, ['Romance', 'Comedy'], ['#E5372B', '#18A957'], '2h 2m'],
  ['movie', 'Paddington 2', 'Paul King', 2017, ['Family', 'Comedy'], ['#FFC21A', '#2D6CDF'], '1h 43m'],
  ['movie', 'Moonlight', 'Barry Jenkins', 2016, ['Drama'], ['#5B4BFF', '#FF8FAB'], '1h 51m'],
  ['movie', 'The Grand Budapest Hotel', 'Wes Anderson', 2014, ['Comedy', 'Adventure'], ['#FF9AB8', '#7A3FD1'], '1h 39m'],
  ['movie', 'Arrival', 'Denis Villeneuve', 2016, ['Sci-fi', 'Drama'], ['#9FB6C8', '#FF7A1A'], '1h 56m'],
  ['movie', 'Coco', 'Lee Unkrich', 2017, ['Animation', 'Family'], ['#FF7A1A', '#8E44FF'], '1h 45m'],
  ['movie', 'Lady Bird', 'Greta Gerwig', 2017, ['Drama', 'Comedy'], ['#FF8FAB', '#FFC21A'], '1h 34m'],
  ['movie', 'Black Panther', 'Ryan Coogler', 2018, ['Action', 'Adventure'], ['#7A3FD1', '#1D1424'], '2h 14m'],
  ['movie', 'Portrait of a Lady on Fire', 'Céline Sciamma', 2019, ['Drama', 'Romance'], ['#FF4D2E', '#2E6B5E'], '2h 2m'],
  ['show', 'The Bear', 'FX', 2022, ['Drama', 'Comedy'], ['#2D6CDF', '#FFC21A'], '3 seasons'],
  ['show', 'Abbott Elementary', 'ABC', 2021, ['Comedy'], ['#FFC21A', '#FF4D2E'], '4 seasons'],
  ['show', 'Severance', 'Apple TV+', 2022, ['Sci-fi', 'Thriller'], ['#9FD4FF', '#1D1424'], '2 seasons'],
  ['show', 'Fleabag', 'BBC', 2016, ['Comedy', 'Drama'], ['#FF4D6D', '#1D1424'], '2 seasons'],
  ['show', 'Blue Eye Samurai', 'Netflix', 2023, ['Animation', 'Action'], ['#2D6CDF', '#FF7A1A'], '1 season'],
  ['show', 'Ted Lasso', 'Apple TV+', 2020, ['Comedy', 'Sports'], ['#FFC21A', '#2D6CDF'], '3 seasons'],
  ['show', 'Squid Game', 'Netflix', 2021, ['Thriller', 'Drama'], ['#FF8FAB', '#18A957'], '3 seasons'],
  ['show', 'Bluey', 'ABC Kids', 2018, ['Family', 'Animation'], ['#7FC8FF', '#FFC21A'], '3 seasons'],
  ['show', 'Shōgun', 'FX', 2024, ['Drama', 'History'], ['#E5372B', '#2E2A3A'], '1 season'],
  ['show', 'Reservation Dogs', 'FX', 2021, ['Comedy', 'Drama'], ['#18A957', '#FF7A1A'], '3 seasons'],
  ['album', 'Blonde', 'Frank Ocean', 2016, ['R&B', 'Alternative'], ['#FFE3C7', '#1D1424'], '17 tracks'],
  ['album', 'Renaissance', 'Beyoncé', 2022, ['Dance', 'Pop'], ['#C9C9D9', '#7A3FD1'], '16 tracks'],
  ['album', 'Made in Lagos', 'Wizkid', 2020, ['Afrobeats'], ['#FFC21A', '#18A957'], '14 tracks'],
  ['album', 'Love Sick', 'Don Toliver', 2023, ['Hip-hop'], ['#FF8FAB', '#5B4BFF'], '15 tracks'],
  ['album', 'Rumours', 'Fleetwood Mac', 1977, ['Rock'], ['#FFC21A', '#7A4B2D'], '11 tracks'],
  ['album', 'Timeless', 'Davido', 2023, ['Afrobeats'], ['#FF4D2E', '#FFC21A'], '17 tracks'],
  ['album', 'SOS', 'SZA', 2022, ['R&B'], ['#7FC8FF', '#1D1424'], '23 tracks'],
  ['album', 'Kind of Blue', 'Miles Davis', 1959, ['Jazz'], ['#2D6CDF', '#FFE3C7'], '5 tracks'],
  ['track', 'Essence', 'Wizkid ft. Tems', 2020, ['Afrobeats'], ['#FF7A1A', '#FF8FAB'], '4:08'],
  ['track', 'Pink + White', 'Frank Ocean', 2016, ['R&B'], ['#FF8FAB', '#FFE3C7'], '3:04'],
  ['track', 'Dreams', 'Fleetwood Mac', 1977, ['Rock'], ['#B49BFF', '#FFC21A'], '4:17'],
  ['track', 'Kill Bill', 'SZA', 2022, ['R&B'], ['#E5372B', '#FFE3C7'], '2:33'],
  ['track', 'Calm Down', 'Rema', 2022, ['Afrobeats'], ['#18A957', '#FFC21A'], '3:59'],
  ['track', 'So What', 'Miles Davis', 1959, ['Jazz'], ['#2D6CDF', '#FF7A1A'], '9:22'],
  ['track', 'Cuff It', 'Beyoncé', 2022, ['Dance'], ['#FF4D2E', '#B49BFF'], '3:45'],
  ['track', 'Unavailable', 'Davido ft. Musa Keys', 2023, ['Afrobeats'], ['#FFC21A', '#FF4D2E'], '2:51'],
];

export const SEED_CATALOG: MediaItem[] = ROWS.map(([kind, title, creator, year, genres, palette, detail], index) => ({
  id: `item_${String(index + 1).padStart(3, '0')}`,
  kind,
  title,
  creator,
  year,
  genres,
  palette,
  motif: index % 6,
  detail,
}));

export const ALL_GENRES: string[] = Array.from(new Set(ROWS.flatMap((row) => row[4]))).sort();
