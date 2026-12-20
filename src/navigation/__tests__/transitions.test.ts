import { sheetTransition } from '../transitions';

describe('sheetTransition', () => {
  it('closes a sheet when its overlay is tapped', () => {
    expect(sheetTransition().backdropBehavior).toBe('dismiss');
    expect(sheetTransition({ snapPoints: [0.8] }).backdropBehavior).toBe('dismiss');
    expect(sheetTransition().gestureEnabled).toBe(true);
  });

  it('keeps a blocking sheet open on an overlay tap or a swipe', () => {
    const options = sheetTransition({ blocking: true });

    expect(options.backdropBehavior).toBe('block');
    expect(options.gestureEnabled).toBe(false);
  });
});
