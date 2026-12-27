import {
  FAILED_NOTE_MS,
  flushHeldWrites,
  getHeldWrites,
  holdWrite,
  isHeld,
  isUndone,
  resetHeldWrites,
  sendAfterHold,
  setClosing,
  setLeaving,
  settleHeldWrites,
  UNDO_DELAY_MS,
  undoWrite,
  undoWriteFor,
} from '../held-writes';

const label = { done: 'Removed from your library', failed: 'Couldn’t remove that', body: 'Arrival' };

describe('held writes', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetHeldWrites();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('waits five seconds with a pop-up, then lets the change go', async () => {
    const send = jest.fn().mockResolvedValue('ok');
    const result = sendAfterHold(label, send, 'tag');

    expect(getHeldWrites()).toEqual([expect.objectContaining({ kind: 'waiting', label })]);
    expect(isHeld('tag')).toBe(true);

    await jest.advanceTimersByTimeAsync(UNDO_DELAY_MS - 1);
    expect(send).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe('ok');
    expect(send).toHaveBeenCalledTimes(1);
    expect(getHeldWrites()).toEqual([]);
    expect(isHeld('tag')).toBe(false);
  });

  it('sends nothing when Undo is pressed, and ends with an error isUndone knows', async () => {
    const send = jest.fn();
    const result = sendAfterHold(label, send);
    const [note] = getHeldWrites();

    undoWrite(note?.id ?? '');

    await expect(result).rejects.toMatchObject({ code: 'UNDONE' });
    expect(isUndone(await result.catch((error: unknown) => error))).toBe(true);
    await jest.advanceTimersByTimeAsync(UNDO_DELAY_MS);
    expect(send).not.toHaveBeenCalled();
    expect(getHeldWrites()).toEqual([]);
  });

  it('undoes by the variables that made the change', async () => {
    const variables = { id: 'a' };
    const result = holdWrite(label, { tag: variables });

    expect(undoWriteFor({ id: 'a' })).toBe(false);
    expect(undoWriteFor(variables)).toBe(true);
    await expect(result).rejects.toMatchObject({ code: 'UNDONE' });
  });

  it('keeps several changes waiting at once, each on its own clock', async () => {
    const first = jest.fn().mockResolvedValue(1);
    const second = jest.fn().mockResolvedValue(2);

    void sendAfterHold(label, first);
    await jest.advanceTimersByTimeAsync(2_000);
    void sendAfterHold({ ...label, body: 'Heat' }, second);
    expect(getHeldWrites()).toHaveLength(2);

    await jest.advanceTimersByTimeAsync(3_000);
    expect(first).toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(2_000);
    expect(second).toHaveBeenCalled();
  });

  it('sends everything waiting at once when the page is left, and skips the wait while away', async () => {
    const waiting = jest.fn().mockResolvedValue('sent');
    const result = sendAfterHold(label, waiting);

    setLeaving(true);
    await expect(result).resolves.toBe('sent');

    const whileAway = jest.fn().mockResolvedValue('now');

    await expect(sendAfterHold(label, whileAway)).resolves.toBe('now');
    expect(getHeldWrites()).toEqual([]);

    setLeaving(false);
    void sendAfterHold(label, jest.fn());
    expect(getHeldWrites()).toHaveLength(1);
  });

  it('closing the page also counts as leaving', async () => {
    const send = jest.fn().mockResolvedValue('sent');
    const result = sendAfterHold(label, send);

    setClosing(true);
    await expect(result).resolves.toBe('sent');
  });

  it('says when a held change is refused, then lets the note go by itself', async () => {
    const result = sendAfterHold(label, () => Promise.reject({ code: 'NETWORK', message: 'Network is down.' }));

    result.catch(() => undefined);
    await jest.advanceTimersByTimeAsync(UNDO_DELAY_MS);
    await expect(result).rejects.toEqual({ code: 'NETWORK', message: 'Network is down.' });
    expect(getHeldWrites()).toEqual([expect.objectContaining({ kind: 'failed', message: 'Network is down.', label })]);

    await jest.advanceTimersByTimeAsync(FAILED_NOTE_MS);
    expect(getHeldWrites()).toEqual([]);
  });

  it('sends at once with no pop-up when there is no label', async () => {
    const send = jest.fn().mockResolvedValue('ok');

    await expect(sendAfterHold(null, send)).resolves.toBe('ok');
    expect(getHeldWrites()).toEqual([]);
  });

  it('settling sends what waits and waits for the answers', async () => {
    let answer: (value: string) => void = () => undefined;
    const send = jest.fn(() => new Promise<string>((resolve) => (answer = resolve)));

    void sendAfterHold(label, send);

    let settled = false;
    const settling = settleHeldWrites(10_000).then(() => (settled = true));

    await jest.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalled();
    expect(settled).toBe(false);

    answer('done');
    await settling;
    expect(settled).toBe(true);
  });

  it('flushing twice sends each change once', async () => {
    const send = jest.fn().mockResolvedValue('ok');

    void sendAfterHold(label, send);
    flushHeldWrites();
    flushHeldWrites();
    await jest.advanceTimersByTimeAsync(UNDO_DELAY_MS);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
