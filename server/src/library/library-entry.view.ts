import { type MediaItemView, toMediaItemView } from '../media/media-item.js';
import type { EntryStatus, LibraryEntryEntity } from './library-entry.entity.js';

export type LibraryEntryView = {
  id: string;
  userId: string;
  item: MediaItemView;
  status: EntryStatus;
  rating: number;
  note: string;
  isPublic: boolean;
  addedAt: string;
  /** When the entry last changed: its status, rating or note. */
  updatedAt: string;
};

/** Needs the entry loaded with its item. */
export const toLibraryEntryView = (row: LibraryEntryEntity): LibraryEntryView => {
  if (!row.item) {
    throw new Error(`Library entry ${row.id} was loaded without its item`);
  }

  return {
    id: row.id,
    userId: row.userId,
    item: toMediaItemView(row.item),
    status: row.status,
    rating: row.rating,
    note: row.note,
    isPublic: row.isPublic,
    addedAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
};

/** What a several-title add did with each pick. */
export type AddEntriesView = {
  /** In the order picked. */
  added: LibraryEntryView[];
  /** Picks the library already had. */
  alreadyIds: string[];
  failed: { itemId: string; code: string; message: string }[];
};

/** What a several-title change did: the entries it changed, and picks that aren't in the library. */
export type ChangeEntriesView = {
  /** Removed entries' ids, or the changed entries' ids, in the order picked. */
  ids: string[];
  missingIds: string[];
};
