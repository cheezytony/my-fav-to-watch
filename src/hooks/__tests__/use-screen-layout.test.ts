import { screenLayoutFor, screenSizeFor } from '../use-screen-layout';

describe('screenSizeFor', () => {
  it('steps from phone to tablet, laptop and large screen at the breakpoints', () => {
    expect(screenSizeFor(390)).toBe('phone');
    expect(screenSizeFor(767)).toBe('phone');
    expect(screenSizeFor(768)).toBe('tablet');
    expect(screenSizeFor(1194)).toBe('tablet');
    expect(screenSizeFor(1440)).toBe('laptop');
    expect(screenSizeFor(1920)).toBe('large');
  });
});

describe('screenLayoutFor', () => {
  it('keeps the bottom tab bar and one column on a phone', () => {
    expect(screenLayoutFor(390)).toEqual(expect.objectContaining({ wide: false, nav: 'tabs', navWidth: 0, columns: 1 }));
  });

  it('gives a tablet the side rail and two columns beside it', () => {
    const layout = screenLayoutFor(1194);

    expect(layout).toEqual(expect.objectContaining({ wide: true, nav: 'rail', navWidth: 92, columns: 2 }));
    expect(layout.contentWidth).toBe(1194 - 92 - 28 * 2);
  });

  it('gives laptops and large screens the full side nav, with more columns and content capped at 1600', () => {
    expect(screenLayoutFor(1440)).toEqual(expect.objectContaining({ nav: 'side', navWidth: 248, columns: 3 }));
    expect(screenLayoutFor(1920)).toEqual(expect.objectContaining({ nav: 'side', navWidth: 272, columns: 4 }));
    expect(screenLayoutFor(2560).contentWidth).toBe(1600 - 56 * 2);
  });
});
