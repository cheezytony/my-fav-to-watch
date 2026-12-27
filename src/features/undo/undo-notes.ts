import type { ApiError } from '@/types';

/** How long Undo stays on offer after a change. The change is already saved; Undo sends its opposite. */
export const UNDO_WINDOW_MS = 5_000;

/** How long a note about something that failed stays up before it goes away by itself. */
export const FAILED_NOTE_MS = 6_000;

/** What the pop-up says about one change. */
export type UndoLabel = {
  /** What the change did, in the past tense: "Removed from your library". */
  done: string;
  /** What to say if the server refuses it: "Couldn’t remove that". */
  failed: string;
  /** The thing it was done to, such as a title. */
  body?: string;
};

export type UndoNote =
  | { kind: 'done'; id: string; label: UndoLabel; startedAt: number; endsAt: number; undoing: boolean }
  | { kind: 'failed'; id: string; label: UndoLabel; message: string };

type Entry = {
  note: UndoNote;
  /** The mutation's variables, so a screen can find the Undo for its own change. */
  tag?: unknown;
  undo?: () => Promise<void>;
  timer?: ReturnType<typeof setTimeout>;
};

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let snapshot: readonly UndoNote[] = [];
let nextId = 0;

const emit = (): void => {
  snapshot = [...entries.values()].map((entry) => entry.note);
  listeners.forEach((listener) => listener());
};

const newId = (): string => `undo-${(nextId += 1)}`;

const messageOf = (error: unknown): string => {
  const message = (error as ApiError | undefined)?.message;

  return typeof message === 'string' && message ? message : 'Something went wrong. Please try again.';
};

/** Takes a note down. Its Undo is no longer on offer. */
export const dismissNote = (id: string): void => {
  const entry = entries.get(id);

  if (!entry || (entry.note.kind === 'done' && entry.note.undoing)) {
    return;
  }

  clearTimeout(entry.timer);
  entries.delete(id);
  emit();
};

/**
 * Says what a change did, with Undo on offer for UNDO_WINDOW_MS. `undo` sends the opposite change;
 * it runs at most once. Gives back the note's id.
 */
export const offerUndo = (label: UndoLabel, undo: () => Promise<void>, { tag, windowMs = UNDO_WINDOW_MS }: { tag?: unknown; windowMs?: number } = {}): string => {
  const id = newId();
  const startedAt = Date.now();
  const entry: Entry = { note: { kind: 'done', id, label, startedAt, endsAt: startedAt + windowMs, undoing: false }, tag, undo };

  entry.timer = setTimeout(() => dismissNote(id), windowMs);
  entries.set(id, entry);
  emit();

  return id;
};

/** Shows that something the person saw happen was refused, and that it was put back. */
export const reportFailed = (label: UndoLabel, error: unknown, { undo = false }: { undo?: boolean } = {}): void => {
  const id = newId();
  const note: UndoNote = { kind: 'failed', id, label: undo ? { ...label, failed: 'Couldn’t undo that' } : label, message: messageOf(error) };
  const entry: Entry = { note };

  entry.timer = setTimeout(() => dismissNote(id), FAILED_NOTE_MS);
  entries.set(id, entry);
  emit();
};

/**
 * Presses Undo: the note shows it is working, the opposite change is sent, and the note goes. If
 * that fails, a note says so. Resolves once it is over either way.
 */
export const pressUndo = async (id: string): Promise<void> => {
  const entry = entries.get(id);

  if (!entry || entry.note.kind !== 'done' || entry.note.undoing || !entry.undo) {
    return;
  }

  const { undo, note } = entry;

  clearTimeout(entry.timer);
  entry.undo = undefined;
  entry.note = { ...note, undoing: true };
  emit();

  try {
    await undo();
  } catch (error) {
    reportFailed(note.label, error, { undo: true });
  } finally {
    entries.delete(id);
    emit();
  }
};

/** Presses the Undo offered for the change made with these variables. Says whether one was on offer. */
export const pressUndoFor = (tag: unknown): boolean => {
  const found = [...entries.entries()].find(([, entry]) => entry.note.kind === 'done' && !entry.note.undoing && entry.tag === tag);

  if (!found) {
    return false;
  }

  void pressUndo(found[0]);

  return true;
};

/** Whether Undo is still on offer for the change made with these variables. */
export const canUndo = (tag: unknown): boolean =>
  [...entries.values()].some((entry) => entry.note.kind === 'done' && !entry.note.undoing && entry.tag === tag);

export const subscribeUndoNotes = (listener: () => void): (() => void) => {
  listeners.add(listener);

  return () => listeners.delete(listener);
};

export const getUndoNotes = (): readonly UndoNote[] => snapshot;

/** For tests: forgets every note without undoing anything. */
export const resetUndoNotes = (): void => {
  entries.forEach((entry) => clearTimeout(entry.timer));
  entries.clear();
  emit();
};
