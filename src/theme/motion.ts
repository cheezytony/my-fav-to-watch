/** Shared motion values. press: a quick squeeze on press-down, then a bouncy spring back past 1. */
export const MOTION = {
  press: {
    scale: {
      button: 0.94,
      card: 0.97,
      icon: 0.88,
    },
    in: { damping: 18, stiffness: 520, mass: 0.6 },
    out: { damping: 7, stiffness: 340, mass: 0.6 },
  },
  /** A control that sent a request morphs into a spinner while it waits, and back once the answer is in. */
  pending: {
    morphMs: 240,
  },
  /** Roughly how long a full-screen close transition takes to settle. */
  screen: {
    closeMs: 450,
  },
  /** Content fades up into place as it arrives; siblings that arrive together follow one another by stepMs. */
  reveal: {
    fadeMs: 280,
    stepMs: 45,
    /** Past this many steps everything left comes in together, so a long list never keeps anyone waiting. */
    maxSteps: 8,
    riseBy: 10,
  },
  /**
   * Parts of a screen that open, close, grow or shrink: a filter panel, a folded list, a row that leaves,
   * a button whose label changes. Everything around them slides to its new place instead of jumping.
   */
  layout: {
    ms: 260,
    /** Leaving is a little quicker than arriving, so a removal feels done as soon as it is asked for. */
    exitMs: 200,
    /** More rows than this arriving or leaving at once (a new filter on a long list) swap without the slide, so a big change stays quick. */
    maxBatch: 8,
    /** In lists longer than this, rows that come, go or trade places do so at once, so a long list stays quick. */
    maxSlidingRows: 40,
    /** How far a grid card shrinks as it leaves. */
    exitScale: 0.94,
  },
  /** Placeholder blocks breathe between dim and full while their content loads. */
  skeleton: {
    pulseMs: 850,
    dimOpacity: 0.45,
  },
} as const;
