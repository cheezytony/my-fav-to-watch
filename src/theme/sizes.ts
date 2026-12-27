export const SIZES = {
  radius: {
    sm: 10,
    md: 16,
    lg: 24,
    /** Cards, panels, sheets and dialogs never go past 24. */
    xl: 24,
    pill: 999,
  },
  control: {
    sm: 36,
    md: 44,
    lg: 52,
  },
  icon: {
    sm: 16,
    md: 20,
    lg: 24,
    /** Cards, panels, sheets and dialogs never go past 24. */
    xl: 24,
  },
  avatar: {
    sm: 32,
    md: 44,
    lg: 72,
    xl: 104,
  },
  poster: {
    width: 112,
    ratio: 1.45,
  },
  /** The remove (x) buttons on rows: small, with a padded touch area. */
  removeButton: 24,
  maxContentWidth: 720,
  tabBarHeight: 68,
} as const;
