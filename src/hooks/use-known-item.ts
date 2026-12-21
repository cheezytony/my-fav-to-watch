import type { MediaItem } from '@/types';
import { useKnownItems } from './use-known-items';

/** One title the app has already shown, or undefined when it isn't known. See useKnownItems. */
export const useKnownItem = (id: string): MediaItem | undefined => useKnownItems(id ? [id] : [])[0];
