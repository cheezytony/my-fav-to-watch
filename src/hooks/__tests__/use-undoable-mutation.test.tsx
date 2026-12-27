import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { getUndoNotes, pressUndo, resetUndoNotes, UNDO_WINDOW_MS } from '@/features/undo/undo-notes';
import { isUndone, useUndoableMutation } from '@/hooks/use-undoable-mutation';

const label = { done: 'Removed from your library', failed: 'Couldn’t remove that', body: 'Arrival' };

const setup = async (send: jest.Mock, revert: jest.Mock = jest.fn().mockResolvedValue(undefined)) => {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: 0, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const shown: string[] = [];
  const rollback = jest.fn();
  const settled = jest.fn();

  const hook = await renderHook(
    () =>
      useUndoableMutation<string, { id: string }, { before: string[] }>({
        undo: () => label,
        revert,
        mutationFn: send,
        onMutate: ({ id }) => {
          const before = [...shown];

          shown.push(id);

          return { before };
        },
        onError: (error, _variables, context) => {
          rollback(isUndone(error) ? 'undone' : 'refused');
          shown.splice(0, shown.length, ...(context?.before ?? []));
        },
        onSettled: () => settled(),
      }),
    { wrapper },
  );

  return { ...hook, shown, rollback, revert, settled };
};

describe('useUndoableMutation', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetUndoNotes();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('saves at once and offers Undo, which goes away by itself', async () => {
    const send = jest.fn().mockResolvedValue('done');
    const onSuccess = jest.fn();
    const { result, shown, revert } = await setup(send);

    await act(async () => {
      result.current.mutate({ id: 'a' }, { onSuccess });
      await jest.advanceTimersByTimeAsync(0);
    });

    expect(shown).toEqual(['a']);
    expect(send).toHaveBeenCalledWith({ id: 'a' });
    expect(onSuccess).toHaveBeenCalledWith('done', { id: 'a' });
    expect(getUndoNotes()).toEqual([expect.objectContaining({ kind: 'done', label })]);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(UNDO_WINDOW_MS);
    });

    expect(getUndoNotes()).toEqual([]);
    expect(revert).not.toHaveBeenCalled();
  });

  it('on Undo puts the screen back, sends the opposite change with the answer, and refreshes', async () => {
    const send = jest.fn().mockResolvedValue('server answer');
    const onUndone = jest.fn();
    const { result, shown, rollback, revert, settled } = await setup(send);

    await act(async () => {
      result.current.mutate({ id: 'a' }, { onUndone });
      await jest.advanceTimersByTimeAsync(0);
    });
    settled.mockClear();

    await act(async () => {
      await pressUndo(getUndoNotes()[0]?.id ?? '');
    });

    expect(shown).toEqual([]);
    expect(rollback).toHaveBeenCalledWith('undone');
    expect(revert).toHaveBeenCalledWith({ id: 'a' }, 'server answer', { before: [] });
    expect(onUndone).toHaveBeenCalledWith({ id: 'a' });
    expect(settled).toHaveBeenCalledTimes(1);
    expect(getUndoNotes()).toEqual([]);
  });

  it('waits for a request still on its way before sending the opposite', async () => {
    let answer: (value: string) => void = () => undefined;
    const send = jest.fn(() => new Promise<string>((resolve) => (answer = resolve)));
    const { result, revert } = await setup(send);

    await act(async () => {
      result.current.mutate({ id: 'a' });
      await jest.advanceTimersByTimeAsync(0);
    });

    let undoing: Promise<void> = Promise.resolve();

    await act(async () => {
      undoing = pressUndo(getUndoNotes()[0]?.id ?? '');
      await jest.advanceTimersByTimeAsync(0);
    });

    expect(revert).not.toHaveBeenCalled();

    await act(async () => {
      answer('late');
      await undoing;
    });

    expect(revert).toHaveBeenCalledWith({ id: 'a' }, 'late', { before: [] });
  });

  it('rolls back and leaves a note when the server refuses', async () => {
    const send = jest.fn().mockRejectedValue({ code: 'FORBIDDEN', message: 'Not yours.' });
    const onError = jest.fn();
    const { result, shown, rollback } = await setup(send);

    await act(async () => {
      result.current.mutate({ id: 'a' }, { onError });
      await jest.advanceTimersByTimeAsync(0);
    });

    expect(shown).toEqual([]);
    expect(rollback).toHaveBeenCalledWith('refused');
    expect(onError).toHaveBeenCalledWith({ code: 'FORBIDDEN', message: 'Not yours.' }, { id: 'a' });
    expect(getUndoNotes()).toEqual([expect.objectContaining({ kind: 'failed', message: 'Not yours.' })]);
  });

  it('answers every call, not only the latest, when several go at once', async () => {
    const send = jest.fn().mockResolvedValue('done');
    const first = jest.fn();
    const second = jest.fn();
    const { result } = await setup(send);

    await act(async () => {
      result.current.mutate({ id: 'a' }, { onSuccess: first });
      result.current.mutate({ id: 'b' }, { onSuccess: second });
      await jest.advanceTimersByTimeAsync(0);
    });

    expect(first).toHaveBeenCalledWith('done', { id: 'a' });
    expect(second).toHaveBeenCalledWith('done', { id: 'b' });
    expect(getUndoNotes()).toHaveLength(2);
  });
});
