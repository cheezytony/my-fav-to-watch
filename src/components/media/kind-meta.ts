import { Clapperboard, Disc3, type LucideIcon, Music2, Tv } from 'lucide-react-native';
import { COLORS } from '@/theme';
import type { EntryStatus, MediaItem, MediaKind } from '@/types';

export const KIND_META: Record<MediaKind, { label: string; plural: string; icon: LucideIcon; color: string }> = {
  movie: { label: 'Movie', plural: 'Movies', icon: Clapperboard, color: COLORS.kind.movie },
  show: { label: 'Show', plural: 'Shows', icon: Tv, color: COLORS.kind.show },
  album: { label: 'Album', plural: 'Albums', icon: Disc3, color: COLORS.kind.album },
  track: { label: 'Track', plural: 'Tracks', icon: Music2, color: COLORS.kind.track },
};

export const STATUS_LABEL: Record<EntryStatus, Record<'watch' | 'listen', string>> = {
  finished: { watch: 'Watched', listen: 'Listened' },
  'in-progress': { watch: 'Watching', listen: 'Listening' },
  'on-repeat': { watch: 'Rewatching', listen: 'On repeat' },
  unwatched: { watch: 'Unwatched', listen: 'Unheard' },
};

const watchOrListen = (kind: MediaKind): 'watch' | 'listen' => (kind === 'movie' || kind === 'show' ? 'watch' : 'listen');

export const statusLabel = (status: EntryStatus, kind: MediaKind): string => STATUS_LABEL[status][watchOrListen(kind)];

const WATCHED_ACTION_LABEL: Record<'mark' | 'unmark', Record<'watch' | 'listen', string>> = {
  mark: { watch: 'Watched it', listen: 'Heard it' },
  unmark: { watch: 'Haven\'t watched it, yet.', listen: 'Haven\'t heard it, yet.' },
};

/** The button that flips an entry between watched (or heard) and not. */
export const watchedActionLabel = (status: EntryStatus, kind: MediaKind): string =>
  WATCHED_ACTION_LABEL[status === 'unwatched' ? 'mark' : 'unmark'][watchOrListen(kind)];

/**
 * The line shown under a title: the lead cast for a movie, the artist and album for a
 * track, and the creator for anything else or when those credits are missing.
 */
export const itemByline = (item: MediaItem): string => {
  if (item.kind === 'movie' && item.cast?.length) {
    return item.cast.slice(0, 2).join(', ');
  }

  if (item.kind === 'track' && item.album) {
    return `${item.creator} · ${item.album}`;
  }

  return item.creator;
};
