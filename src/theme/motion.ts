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
  /** Placeholder blocks breathe between dim and full while their content loads. */
  skeleton: {
    pulseMs: 850,
    dimOpacity: 0.45,
  },
} as const;
