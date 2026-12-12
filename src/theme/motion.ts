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
  /** Roughly how long a full-screen close transition takes to settle. */
  screen: {
    closeMs: 450,
  },
} as const;
