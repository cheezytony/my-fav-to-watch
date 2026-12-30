import { act, renderHook } from '@testing-library/react-native';
import { watch } from '@/components/schedule/__fixtures__/watch';
import { useCalendarDrag } from '../use-calendar-drag';

const move = (dy: number) => ({ dx: 0, dy, x: 0, y: dy, scrolled: 0 });

/** Thirty minutes a point down, for easy sums. */
const locate = (event: { startsAt: string }, { dy }: { dy: number }): Date => new Date(Date.parse(event.startsAt) + dy * 30 * 60_000);

describe('useCalendarDrag', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 30, 12) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows where a watch would land and saves the drop', async () => {
    const onDrop = jest.fn();
    const event = watch();
    const { result } = await renderHook(() => useCalendarDrag(locate, onDrop));

    expect(result.current.handlersFor(event).enabled).toBe(true);

    await act(() => {
      result.current.handlersFor(event).onStart();
      result.current.handlersFor(event).onMove(move(2));
    });

    expect(result.current.drag?.target.startsAt).toEqual(new Date(2026, 11, 30, 21));

    await act(() => result.current.handlersFor(event).onEnd(move(2)));

    expect(result.current.drag).toBeNull();
    expect(onDrop).toHaveBeenCalledWith(event, expect.objectContaining({ startsAt: new Date(2026, 11, 30, 21), past: false, changed: true }));
  });

  it('does nothing for a drop in the past, in place, or called off', async () => {
    const onDrop = jest.fn();
    const event = watch();
    const { result } = await renderHook(() => useCalendarDrag(locate, onDrop));

    await act(() => result.current.handlersFor(event).onEnd(move(-20)));
    await act(() => result.current.handlersFor(event).onEnd(move(0)));
    await act(() => result.current.handlersFor(event).onEnd(null));

    expect(onDrop).not.toHaveBeenCalled();
  });

  it('keeps answered watches and calendars without a save from dragging', async () => {
    const { result } = await renderHook(() => useCalendarDrag(locate));

    expect(result.current.handlersFor(watch()).enabled).toBe(false);

    const { result: withSave } = await renderHook(() => useCalendarDrag(locate, jest.fn()));

    expect(withSave.current.handlersFor(watch({ status: 'watched' })).enabled).toBe(false);
  });

  it('ignores the tap that ends a drag', async () => {
    const onPress = jest.fn();
    const { result } = await renderHook(() => useCalendarDrag(locate, jest.fn()));

    await act(() => result.current.handlersFor(watch()).onEnd(null));
    result.current.guard(onPress)('first');
    jest.advanceTimersByTime(500);
    result.current.guard(onPress)('second');

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledWith('second');
  });
});
