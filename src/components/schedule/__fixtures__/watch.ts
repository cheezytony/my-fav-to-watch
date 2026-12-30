import type { MediaItem, WatchEvent } from '@/types';

export const show: MediaItem = {
  id: 'tmt_95396',
  kind: 'show',
  title: 'Severance',
  creator: 'Dan Erickson',
  year: 2022,
  genres: ['Drama'],
  palette: ['#000000', '#FFFFFF'],
  motif: 0,
  detail: '2 seasons',
};

export const watch = (overrides: Partial<WatchEvent> = {}): WatchEvent => ({
  id: 'w1',
  item: show,
  season: 1,
  episode: 3,
  episodeTitle: 'In Perpetuity',
  startsAt: new Date(2026, 11, 30, 20, 0).toISOString(),
  endsAt: new Date(2026, 11, 30, 20, 50).toISOString(),
  status: 'planned',
  pinned: false,
  planId: 'p1',
  needsAnswer: false,
  ...overrides,
});
