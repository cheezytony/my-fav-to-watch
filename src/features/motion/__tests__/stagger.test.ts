import { assignStaggerIndexes, staggerDelay, wrapperLayout } from '../stagger';

describe('staggerDelay', () => {
  it('waits one step for each place', () => {
    expect(staggerDelay(0, { stepMs: 50, maxSteps: 8 })).toBe(0);
    expect(staggerDelay(3, { stepMs: 50, maxSteps: 8 })).toBe(150);
  });

  it('stops growing past the last step, so long lists never drag', () => {
    expect(staggerDelay(40, { stepMs: 50, maxSteps: 8 })).toBe(400);
  });

  it('treats a negative place as the first', () => {
    expect(staggerDelay(-2, { stepMs: 50, maxSteps: 8 })).toBe(0);
  });
});

describe('assignStaggerIndexes', () => {
  it('numbers a first batch in order', () => {
    expect([...assignStaggerIndexes(['a', 'b', 'c'], new Map())]).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
  });

  it('keeps the place of keys already seen and numbers new ones from 0', () => {
    const first = assignStaggerIndexes(['header', 'search', 'loading'], new Map());
    const second = assignStaggerIndexes(['header', 'search', 'row-1', 'row-2'], first);

    expect(second.get('header')).toBe(0);
    expect(second.get('search')).toBe(1);
    expect(second.get('row-1')).toBe(0);
    expect(second.get('row-2')).toBe(1);
    expect(second.has('loading')).toBe(false);
  });
});

describe('wrapperLayout', () => {
  it('copies how a child sits in its column', () => {
    expect(wrapperLayout({ flexGrow: 0, flexShrink: 1, minHeight: 0, padding: 12, gap: 8 })).toEqual({ flexGrow: 0, flexShrink: 1, minHeight: 0 });
  });

  it('keeps an auto margin that pushes a footer down', () => {
    expect(wrapperLayout({ gap: 12, marginTop: 'auto' })).toEqual({ marginTop: 'auto' });
  });

  it('ignores other margins and missing styles', () => {
    expect(wrapperLayout({ marginTop: 16 })).toEqual({});
    expect(wrapperLayout(undefined)).toEqual({});
    expect(wrapperLayout([{ flex: 1 }])).toEqual({});
  });
});
