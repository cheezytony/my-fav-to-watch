import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { getHeldWrites, resetHeldWrites, UNDO_DELAY_MS, undoWrite } from '@/features/undo/held-writes';
import { useUndoableMutation } from '@/hooks/use-undoable-mutation';

const label = { done: 'Removed from your library', failed: 'Couldn’t remove that', body: 'Arrival' };

const setup = async (send: jest.Mock) => {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: 0, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }): ReactElement => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const shown: string[] = [];
  const rollback = jest.fn();

  const hook = await renderHook(
    () =>
      useUndoableMutation<string, { id: string }, { before: string[] }>({
        undo: () => label,
        mutationFn: send,
        onMutate: ({ id }) => {
          const before = [...shown];

          shown.push(id);

          return { before };
        },
        onError: (_error, _variables, context) => {
          rollback();
          shown.splice(0, shown.length, ...(context?.before ?? []));
        },
      }),
    { wrapper },
  );

  return { ...hook, shown, rollback };
};

describe('useUndoableMutation', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetHeldWrites();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the change at once, waits without a spinner, then sends', async () => {
    const send = jest.fn().mockResolvedValue('done');
    const onSuccess = jest.fn();
    const { result, shown } = await setup(send);

    await act(async () => {
      result.current.mutate({ id: 'a' }, { onSuccess });
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(shown).toEqual(['a']);
    expect(getHeldWrites()).toHaveLength(1);
    expect(result.current.isHolding).toBe(true);
    expect(result.current.isPending).toBe(false);
    expect(send).not.toHaveBeenCalled();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(UNDO_DELAY_MS);
    });
    expect(send).toHaveBeenCalledWith({ id: 'a' });
    expect(onSuccess).toHaveBeenCalledWith('done', { id: 'a' });
    expect(result.current.isHolding).toBe(false);
  });

  it('puts the change back on Undo, sends nothing, and calls onUndone instead of onError', async () => {
    const send = jest.fn();
    const onError = jest.fn();
    const onUndone = jest.fn();
    const { result, shown, rollback } = await setup(send);

    await act(async () => {
      result.current.mutate({ id: 'a' }, { onError, onUndone });
      await jest.advanceTimersByTimeAsync(0);
    });

    await act(async () => {
      undoWrite(getHeldWrites()[0]?.id ?? '');
      await jest.advanceTimersByTimeAsync(UNDO_DELAY_MS);
    });

    expect(send).not.toHaveBeenCalled();
    expect(rollback).toHaveBeenCalledTimes(1);
    expect(shown).toEqual([]);
    expect(onUndone).toHaveBeenCalledWith({ id: 'a' });
    expect(onError).not.toHaveBeenCalled();
  });

  it('answers every call, not only the latest, when several wait at once', async () => {
    const send = jest.fn().mockResolvedValue('done');
    const first = jest.fn();
    const second = jest.fn();
    const { result } = await setup(send);

    await act(async () => {
      result.current.mutate({ id: 'a' }, { onSuccess: first });
      result.current.mutate({ id: 'b' }, { onSuccess: second });
      await jest.advanceTimersByTimeAsync(0);
    });

    expect(getHeldWrites()).toHaveLength(2);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(UNDO_DELAY_MS);
    });

    expect(first).toHaveBeenCalledWith('done', { id: 'a' });
    expect(second).toHaveBeenCalledWith('done', { id: 'b' });
  });

  it('rolls back and leaves a note when the server refuses', async () => {
    const send = jest.fn().mockRejectedValue({ code: 'FORBIDDEN', message: 'Not yours.' });
    const onError = jest.fn();
    const { result, shown } = await setup(send);

    await act(async () => {
      result.current.mutate({ id: 'a' }, { onError });
      await jest.advanceTimersByTimeAsync(UNDO_DELAY_MS);
    });

    expect(shown).toEqual([]);
    expect(onError).toHaveBeenCalledWith({ code: 'FORBIDDEN', message: 'Not yours.' }, { id: 'a' });
    expect(getHeldWrites()).toEqual([expect.objectContaining({ kind: 'failed', message: 'Not yours.' })]);
  });
});
