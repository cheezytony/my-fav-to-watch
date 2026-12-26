import type { ConfirmRequest, Notice } from '@/context/sheet-context';
import type { AddOutcome } from '@/features/library/add-entries';
import type { EntryStatus, LibraryEntry, MediaItem, MediaKind, Playlist } from '@/types';
import { matchesText } from './list-query';

/** Picked rows, in the order picked. */
export type Selection<T> = readonly T[];

/** Picks the row, or lets it go if it was picked. Nothing more is picked once `max` are. */
export const toggleSelected = <T,>(picked: Selection<T>, row: T, keyOf: (row: T) => string, max: number): T[] => {
  const key = keyOf(row);

  if (picked.some((each) => keyOf(each) === key)) {
    return picked.filter((each) => keyOf(each) !== key);
  }

  return picked.length >= max ? [...picked] : [...picked, row];
};

/** Picks every row not picked yet, in list order, until `max` are picked. */
export const selectEvery = <T,>(picked: Selection<T>, rows: readonly T[], keyOf: (row: T) => string, max: number): T[] => {
  const held = new Set(picked.map(keyOf));
  const next = [...picked];

  for (const row of rows) {
    if (next.length >= max) {
      break;
    }

    if (!held.has(keyOf(row))) {
      held.add(keyOf(row));
      next.push(row);
    }
  }

  return next;
};

/** Lets every one of these rows go. */
export const unselectEvery = <T,>(picked: Selection<T>, rows: readonly T[], keyOf: (row: T) => string): T[] => {
  const gone = new Set(rows.map(keyOf));

  return picked.filter((each) => !gone.has(keyOf(each)));
};

/** Whether every one of these rows is picked, so the button over them can offer to let them all go. */
export const everySelected = <T,>(picked: Selection<T>, rows: readonly T[], keyOf: (row: T) => string): boolean => {
  const held = new Set(picked.map(keyOf));

  return rows.length > 0 && rows.every((row) => held.has(keyOf(row)));
};

/** The words a title is found by: its name, its people and its album. */
export const itemSearchFields = (item: MediaItem): (string | undefined)[] => [item.title, item.creator, item.album, ...(item.cast ?? [])];

/** Whether a title matches what was typed. */
export const itemMatches = (item: MediaItem, search: string): boolean => matchesText(search, itemSearchFields(item));

/** Whether a playlist matches what was typed: its name, description, owner or any title in it. */
export const playlistMatches = (playlist: Pick<Playlist, 'title' | 'description' | 'owner' | 'items'>, search: string): boolean =>
  matchesText(search, [playlist.title, playlist.description, playlist.owner.name]) || playlist.items.some((item) => itemMatches(item, search));

/** "Dune" for one title, "3 titles" for more. */
export const countTitles = (count: number, single?: string): string => (count === 1 ? (single ?? '1 title') : `${count} titles`);

type Verb = 'watch' | 'listen' | 'mixed';

const verbOf = (kinds: readonly MediaKind[]): Verb => {
  const watch = kinds.some((kind) => kind === 'movie' || kind === 'show');
  const listen = kinds.some((kind) => kind === 'album' || kind === 'track');

  return watch && listen ? 'mixed' : listen ? 'listen' : 'watch';
};

const MARK_LABEL: Record<Verb, Record<'done' | 'notYet', string>> = {
  watch: { done: 'Mark watched', notYet: 'Mark unwatched' },
  listen: { done: 'Mark heard', notYet: 'Mark unheard' },
  mixed: { done: 'Mark finished', notYet: 'Mark not yet' },
};

const MARKED_AS: Record<Verb, Record<'done' | 'notYet', string>> = {
  watch: { done: 'watched', notYet: 'unwatched' },
  listen: { done: 'heard', notYet: 'unheard' },
  mixed: { done: 'finished', notYet: 'not yet watched or heard' },
};

/** The two status buttons for picked titles, worded for what they are: "Mark watched", "Mark heard"... */
export const markLabels = (kinds: readonly MediaKind[]): { done: string; notYet: string } => MARK_LABEL[verbOf(kinds)];

/** The status a mark button sets. */
export const MARK_STATUS: Record<'done' | 'notYet', EntryStatus> = { done: 'finished', notYet: 'unwatched' };

/** The notice after a mark: "3 titles marked watched". */
export const markedNotice = (entries: readonly Pick<LibraryEntry, 'item'>[], mark: 'done' | 'notYet'): string =>
  `${countTitles(entries.length, entries[0]?.item.title)} marked ${MARKED_AS[verbOf(entries.map((entry) => entry.item.kind))][mark]}`;

/** The question asked before several titles leave the library. */
export const removeEntriesConfirm = (entries: readonly Pick<LibraryEntry, 'item'>[]): ConfirmRequest => ({
  title: `Remove ${countTitles(entries.length, entries[0]?.item.title)}?`,
  message:
    entries.length === 1
      ? 'It leaves your library and your public profile. Your rating and note go too. You can add it again any time.'
      : 'They leave your library and your public profile, with their ratings and notes. You can add them again any time.',
  confirmLabel: entries.length === 1 ? 'Remove it' : `Remove ${entries.length}`,
  cancelLabel: entries.length === 1 ? 'Keep it' : 'Keep them',
  tone: 'danger',
});

/** The question asked before several titles leave a shared playlist. */
export const removeItemsConfirm = (items: readonly MediaItem[], playlistTitle: string, memberCount: number): ConfirmRequest => ({
  title: `Remove ${countTitles(items.length, items[0]?.title)}?`,
  message:
    memberCount > 1
      ? `${items.length === 1 ? 'It leaves' : 'They leave'} “${playlistTitle}” for everyone in it. The titles below move up to close the gaps.`
      : `${items.length === 1 ? 'It leaves' : 'They leave'} “${playlistTitle}”. The titles below move up to close the gaps.`,
  confirmLabel: items.length === 1 ? 'Remove it' : `Remove ${items.length}`,
  cancelLabel: items.length === 1 ? 'Keep it' : 'Keep them',
  tone: 'danger',
});

/** What a one-tap add of picked titles says: what went in, what was there already and what failed. */
export const libraryAddNotice = (outcome: AddOutcome): Notice => {
  const { added, alreadyIds, failed } = outcome;
  const parts = [
    added.length > 0 ? `${countTitles(added.length, added[0]?.item.title)} added as not watched or heard yet.` : '',
    alreadyIds.length > 0 ? `${countTitles(alreadyIds.length)} ${alreadyIds.length === 1 ? 'was' : 'were'} already in your library.` : '',
    failed.length > 0 ? `${countTitles(failed.length)} couldn’t be added: ${failed[0]?.error.message ?? 'something went wrong.'}` : '',
  ].filter(Boolean);

  if (added.length === 0 && failed.length > 0) {
    return { title: 'Couldn’t add those', body: parts.join(' '), tone: 'error' };
  }

  return { title: added.length > 0 ? 'Added to your library' : 'Already in your library', body: parts.join(' '), tone: added.length > 0 ? 'success' : 'info' };
};
