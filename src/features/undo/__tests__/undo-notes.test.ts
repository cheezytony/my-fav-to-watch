import {
  canUndo,
  dismissNote,
  FAILED_NOTE_MS,
  getUndoNotes,
  offerUndo,
  pressUndo,
  pressUndoFor,
  reportFailed,
  resetUndoNotes,
  UNDO_WINDOW_MS,
} from '../undo-notes';

const label = { done: 'Removed from your library', failed: 'Couldn’t remove that', body: 'Arrival' };

describe('undo notes', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetUndoNotes();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('offers Undo for five seconds, then takes the note down without undoing', async () => {
    const undo = jest.fn().mockResolvedValue(undefined);

    offerUndo(label, undo, { tag: 'tag' });

    expect(getUndoNotes()).toEqual([expect.objectContaining({ kind: 'done', label, undoing: false })]);
    expect(canUndo('tag')).toBe(true);

    await jest.advanceTimersByTimeAsync(UNDO_WINDOW_MS);

    expect(getUndoNotes()).toEqual([]);
    expect(canUndo('tag')).toBe(false);
    expect(undo).not.toHaveBeenCalled();
  });

  it('runs the undo once, shows it working, then takes the note down', async () => {
    let finish: () => void = () => undefined;
    const undo = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const id = offerUndo(label, undo);
    const pressing = pressUndo(id);

    expect(getUndoNotes()).toEqual([expect.objectContaining({ kind: 'done', undoing: true })]);

    void pressUndo(id);
    // Running out of time while it works doesn't take the note away.
    await jest.advanceTimersByTimeAsync(UNDO_WINDOW_MS);
    dismissNote(id);
    expect(getUndoNotes()).toHaveLength(1);

    finish();
    await pressing;

    expect(undo).toHaveBeenCalledTimes(1);
    expect(getUndoNotes()).toEqual([]);
  });

  it('presses Undo by the variables that made the change', async () => {
    const variables = { id: 'a' };
    const undo = jest.fn().mockResolvedValue(undefined);

    offerUndo(label, undo, { tag: variables });

    expect(pressUndoFor({ id: 'a' })).toBe(false);
    expect(pressUndoFor(variables)).toBe(true);
    await jest.advanceTimersByTimeAsync(0);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(canUndo(variables)).toBe(false);
  });

  it('says so when the undo itself is refused', async () => {
    const id = offerUndo(label, () => Promise.reject({ code: 'NETWORK', message: 'Network is down.' }));

    await pressUndo(id);

    expect(getUndoNotes()).toEqual([
      expect.objectContaining({ kind: 'failed', message: 'Network is down.', label: expect.objectContaining({ failed: 'Couldn’t undo that' }) }),
    ]);
  });

  it('keeps several notes, each on its own clock', async () => {
    offerUndo(label, jest.fn());
    await jest.advanceTimersByTimeAsync(2_000);
    offerUndo({ ...label, body: 'Heat' }, jest.fn());

    expect(getUndoNotes()).toHaveLength(2);
    await jest.advanceTimersByTimeAsync(3_000);
    expect(getUndoNotes()).toEqual([expect.objectContaining({ label: expect.objectContaining({ body: 'Heat' }) })]);
  });

  it('says when a change was refused, then lets the note go by itself', async () => {
    reportFailed(label, { code: 'FORBIDDEN', message: 'Not yours.' });

    expect(getUndoNotes()).toEqual([expect.objectContaining({ kind: 'failed', message: 'Not yours.', label })]);
    await jest.advanceTimersByTimeAsync(FAILED_NOTE_MS);
    expect(getUndoNotes()).toEqual([]);
  });
});
