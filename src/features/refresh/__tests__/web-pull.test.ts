import { isAtTop, isPastThreshold, PULL_MAX, PULL_THRESHOLD, resistPull, scrollableNodeOf } from '@/features/refresh/web-pull';

describe('resistPull', () => {
  it('stays put for no drag or a drag upwards', () => {
    expect(resistPull(0)).toBe(0);
    expect(resistPull(-40)).toBe(0);
  });

  it('grows with the drag but more slowly, and never passes the cap', () => {
    expect(resistPull(40)).toBeGreaterThan(0);
    expect(resistPull(40)).toBeLessThanOrEqual(40);
    expect(resistPull(80)).toBeGreaterThan(resistPull(40));
    expect(resistPull(10_000)).toBeLessThanOrEqual(PULL_MAX);
  });

  it('needs a deliberate pull to reach the threshold, not a nudge', () => {
    expect(isPastThreshold(resistPull(50))).toBe(false);
    expect(isPastThreshold(resistPull(160))).toBe(true);
    expect(isPastThreshold(PULL_THRESHOLD)).toBe(true);
  });
});

describe('isAtTop', () => {
  it('counts zero and the fractions a zoomed page reports as the top', () => {
    expect(isAtTop(0)).toBe(true);
    expect(isAtTop(0.4)).toBe(true);
    expect(isAtTop(12)).toBe(false);
  });
});

describe('scrollableNodeOf', () => {
  it('takes the element a web ScrollView scrolls, or the element itself', () => {
    const element = Object.assign(new EventTarget(), { scrollTop: 0 });

    expect(scrollableNodeOf({ getScrollableNode: () => element })).toBe(element);
    expect(scrollableNodeOf(element)).toBe(element);
  });

  it('gives null for an empty ref or something that is not an element', () => {
    expect(scrollableNodeOf(null)).toBeNull();
    expect(scrollableNodeOf({ scrollTo: jest.fn() })).toBeNull();
  });
});
