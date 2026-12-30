import { act, renderHook } from '@testing-library/react-native';
import { PULL_THRESHOLD, WHEEL_RELEASE_MS, WHEEL_SETTLE_MS } from '@/features/refresh/web-pull';
import { useWebPullGesture } from '@/hooks/use-web-pull-gesture';

type FakeScroller = EventTarget & { scrollTop: number };

const makeScroller = (): FakeScroller => Object.assign(new EventTarget(), { scrollTop: 0 });

const touch = (type: string, clientY?: number): Event =>
  Object.assign(new Event(type, { cancelable: true }), { touches: clientY === undefined ? [] : [{ clientY }] });

const wheel = (deltaY: number): Event => Object.assign(new Event('wheel'), { deltaY });

describe('useWebPullGesture', () => {
  let node: FakeScroller;
  const onRefresh = jest.fn();

  // One ref for the life of the hook, as useRef gives a screen.
  const renderGesture = async (options: { enabled?: boolean; refreshing?: boolean } = {}) => {
    const scrollRef = { current: node };

    return renderHook(() => useWebPullGesture({ scrollRef, enabled: options.enabled ?? true, refreshing: options.refreshing ?? false, onRefresh }));
  };

  beforeEach(() => {
    node = makeScroller();
    onRefresh.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('pulls the indicator down with a finger at the top and refreshes when let go past the threshold', async () => {
    const { result } = await renderGesture();

    await act(async () => {
      node.dispatchEvent(touch('touchstart', 100));
      node.dispatchEvent(touch('touchmove', 140));
    });
    expect(result.current).toBeGreaterThan(0);
    expect(result.current).toBeLessThan(PULL_THRESHOLD);

    const move = touch('touchmove', 320);

    await act(async () => {
      node.dispatchEvent(move);
    });
    expect(move.defaultPrevented).toBe(true);
    expect(result.current).toBeGreaterThanOrEqual(PULL_THRESHOLD);

    await act(async () => {
      node.dispatchEvent(touch('touchend'));
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(0);
  });

  it('does nothing for a short pull, or for a touch that starts below the top', async () => {
    const { result } = await renderGesture();

    await act(async () => {
      node.dispatchEvent(touch('touchstart', 100));
      node.dispatchEvent(touch('touchmove', 130));
      node.dispatchEvent(touch('touchend'));
    });
    expect(onRefresh).not.toHaveBeenCalled();

    node.scrollTop = 200;

    await act(async () => {
      node.dispatchEvent(touch('touchstart', 100));
      node.dispatchEvent(touch('touchmove', 400));
      node.dispatchEvent(touch('touchend'));
    });
    expect(onRefresh).not.toHaveBeenCalled();
    expect(result.current).toBe(0);
  });

  it('leaves a touch alone that something under the finger already took, such as a dragged watch', async () => {
    const { result } = await renderGesture();
    const taken = touch('touchmove', 320);

    taken.preventDefault();

    await act(async () => {
      node.dispatchEvent(touch('touchstart', 100));
      node.dispatchEvent(taken);
      node.dispatchEvent(touch('touchmove', 340));
      node.dispatchEvent(touch('touchend'));
    });
    expect(result.current).toBe(0);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('lets an upward drag scroll the page as usual', async () => {
    await renderGesture();

    const move = touch('touchmove', 40);

    await act(async () => {
      node.dispatchEvent(touch('touchstart', 100));
      node.dispatchEvent(move);
    });
    expect(move.defaultPrevented).toBe(false);
  });

  it('ignores pulls while a refresh is loading, and listens to nothing when turned off', async () => {
    await renderGesture({ refreshing: true });

    await act(async () => {
      node.dispatchEvent(touch('touchstart', 100));
      node.dispatchEvent(touch('touchmove', 400));
      node.dispatchEvent(touch('touchend'));
    });
    expect(onRefresh).not.toHaveBeenCalled();

    node = makeScroller();

    const { result } = await renderGesture({ enabled: false });

    await act(async () => {
      node.dispatchEvent(touch('touchstart', 100));
      node.dispatchEvent(touch('touchmove', 400));
      node.dispatchEvent(touch('touchend'));
    });
    expect(onRefresh).not.toHaveBeenCalled();
    expect(result.current).toBe(0);
  });

  it('treats a trackpad scroll up, once the page has settled at the top, as a pull', async () => {
    jest.useFakeTimers();
    await renderGesture();

    await act(async () => {
      jest.advanceTimersByTime(WHEEL_SETTLE_MS);
      for (let step = 0; step < 8; step += 1) {
        node.dispatchEvent(wheel(-30));
      }
    });
    expect(onRefresh).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(WHEEL_RELEASE_MS);
    });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('doesn’t refresh when a fling up only just reached the top', async () => {
    jest.useFakeTimers();
    node.scrollTop = 300;
    await renderGesture();

    await act(async () => {
      node.scrollTop = 0;
      node.dispatchEvent(new Event('scroll'));
      for (let step = 0; step < 8; step += 1) {
        node.dispatchEvent(wheel(-30));
      }
      jest.advanceTimersByTime(WHEEL_RELEASE_MS);
    });
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
