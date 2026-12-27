import type { ApiError } from '@/types';

/** How long a change waits on screen, with its Undo button, before it goes to the server. */
export const UNDO_DELAY_MS = 5_000;

/** How long a note about a change that failed stays up before it goes away by itself. */
export const FAILED_NOTE_MS = 6_000;

/** How long signing out waits for held changes to finish sending before it goes on anyway. */
export const SETTLE_TIMEOUT_MS = 4_000;

/** What the pop-up says about one change. */
export type WriteLabel = {
  /** What the change did, in the past tense: "Removed from your library". */
  done: string;
  /** What to say if the server refuses it: "Couldn’t remove that". */
  failed: string;
  /** The thing it was done to, such as a title. */
  body?: string;
};

export type HeldWriteNote =
  | { kind: 'waiting'; id: string; label: WriteLabel; startedAt: number; endsAt: number }
  | { kind: 'failed'; id: string; label: WriteLabel; message: string };

const UNDONE_CODE = 'UNDONE';

/** The error a held change ends with when the person presses Undo. Nothing was sent. */
export const undoneError = (): ApiError => ({ code: UNDONE_CODE, message: 'Undone.' });

export const isUndone = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === UNDONE_CODE;

type Entry = {
  note: HeldWriteNote;
  /** The mutation's variables, so a screen can tell its own change is still waiting. */
  tag?: unknown;
  resolve?: () => void;
  reject?: (error: ApiError) => void;
  timer?: ReturnType<typeof setTimeout>;
};

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
const sending = new Set<Promise<unknown>>();
let snapshot: readonly HeldWriteNote[] = [];
let nextId = 0;
let leaving = false;
let closing = false;

const emit = (): void => {
  snapshot = [...entries.values()].map((entry) => entry.note);
  listeners.forEach((listener) => listener());
};

/** Ends a waiting change: it goes to the server now, or, with `undo`, never. */
const end = (id: string, outcome: 'send' | 'undo'): void => {
  const entry = entries.get(id);

  if (!entry || entry.note.kind !== 'waiting') {
    return;
  }

  clearTimeout(entry.timer);
  entries.delete(id);
  emit();

  if (outcome === 'send') {
    entry.resolve?.();
  } else {
    entry.reject?.(undoneError());
  }
};

/**
 * Holds a change for UNDO_DELAY_MS with an Undo pop-up. Resolves when it should go to the server:
 * the time ran out, or the page is being left. Rejects with undoneError() when the person presses
 * Undo. While the page is hidden or closing, a change goes at once.
 */
export const holdWrite = (label: WriteLabel, options: { tag?: unknown; durationMs?: number } = {}): Promise<void> =>
  new Promise<void>((resolve, reject) => {
    if (leaving) {
      resolve();

      return;
    }

    const id = `write-${(nextId += 1)}`;
    const startedAt = Date.now();
    const duration = options.durationMs ?? UNDO_DELAY_MS;
    const entry: Entry = { note: { kind: 'waiting', id, label, startedAt, endsAt: startedAt + duration }, tag: options.tag, resolve, reject };

    entry.timer = setTimeout(() => end(id, 'send'), duration);
    entries.set(id, entry);
    emit();
  });

/** Cancels a waiting change. Its screen puts things back as they were. */
export const undoWrite = (id: string): void => end(id, 'undo');

/** Cancels the waiting change made with these variables, if there is one. Says whether there was. */
export const undoWriteFor = (tag: unknown): boolean => {
  const found = [...entries.entries()].find(([, entry]) => entry.note.kind === 'waiting' && entry.tag === tag);

  if (!found) {
    return false;
  }

  end(found[0], 'undo');

  return true;
};

/** Sends every waiting change now, such as when the page is closing or the app goes to the background. */
export const flushHeldWrites = (): void => {
  [...entries.keys()].forEach((id) => end(id, 'send'));
};

export const dismissNote = (id: string): void => {
  const entry = entries.get(id);

  if (!entry || entry.note.kind !== 'failed') {
    return;
  }

  clearTimeout(entry.timer);
  entries.delete(id);
  emit();
};

/** Shows that a change the person saw happen was refused, and that it was put back. */
export const reportWriteFailed = (label: WriteLabel, error: unknown): void => {
  const id = `write-${(nextId += 1)}`;
  const message = typeof (error as ApiError | undefined)?.message === 'string' && (error as ApiError).message ? (error as ApiError).message : 'Something went wrong. Please try again.';
  const entry: Entry = { note: { kind: 'failed', id, label, message } };

  entry.timer = setTimeout(() => dismissNote(id), FAILED_NOTE_MS);
  entries.set(id, entry);
  emit();
};

/** Whether a change with these variables is still waiting to be sent. */
export const isHeld = (tag: unknown): boolean => [...entries.values()].some((entry) => entry.note.kind === 'waiting' && entry.tag === tag);

/**
 * Waits out the hold, then sends. A label of null sends at once with no pop-up. If the server
 * refuses a change that was held, a note says so; the caller's own rollback puts things back.
 */
export const sendAfterHold = async <T>(label: WriteLabel | null, send: () => Promise<T>, tag?: unknown): Promise<T> => {
  if (label) {
    await holdWrite(label, { tag });
  }

  const request = send();

  sending.add(request);

  try {
    return await request;
  } catch (error) {
    if (label) {
      reportWriteFailed(label, error);
    }

    throw error;
  } finally {
    sending.delete(request);
  }
};

/** Sends everything that is waiting and resolves once it has all been answered, or after timeoutMs. */
export const settleHeldWrites = async (timeoutMs: number = SETTLE_TIMEOUT_MS): Promise<void> => {
  flushHeldWrites();
  // Let the released holds start their requests before counting them.
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

  let timer: ReturnType<typeof setTimeout> | undefined;

  await Promise.race([
    Promise.allSettled([...sending]),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, timeoutMs);
    }),
  ]);
  clearTimeout(timer);
};

/** While true (the tab is hidden or the app is in the background), changes skip the hold and go at once. */
export const setLeaving = (value: boolean): void => {
  leaving = value;

  if (value) {
    flushHeldWrites();
  }
};

export const isLeaving = (): boolean => leaving;

/** While true, the page itself is going away (pagehide), so requests must outlive it. */
export const setClosing = (value: boolean): void => {
  closing = value;

  if (value) {
    setLeaving(true);
  }
};

export const isClosing = (): boolean => closing;

export const subscribeHeldWrites = (listener: () => void): (() => void) => {
  listeners.add(listener);

  return () => listeners.delete(listener);
};

export const getHeldWrites = (): readonly HeldWriteNote[] => snapshot;

/** For tests: forgets everything, without sending or undoing. */
export const resetHeldWrites = (): void => {
  entries.forEach((entry) => clearTimeout(entry.timer));
  entries.clear();
  sending.clear();
  leaving = false;
  closing = false;
  emit();
};
