import { Clapperboard, Disc3, type LucideIcon, Music2, Tv } from 'lucide-react-native';
import { COLORS } from '@/theme';
import type { EntryStatus, MediaKind } from '@/types';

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
};

export const statusLabel = (status: EntryStatus, kind: MediaKind): string =>
  STATUS_LABEL[status][kind === 'movie' || kind === 'show' ? 'watch' : 'listen'];
