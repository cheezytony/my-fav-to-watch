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
  /** Window widths where the layout steps up: tablet gets a side rail, laptop a full side nav. */
  breakpoint: {
    tablet: 768,
    laptop: 1280,
    large: 1680,
  },
  /** On bigger screens a sheet floats as a dialog this wide at most. */
  dialogWidth: 560,
  /** The widest a page's content grows on big screens, beside the side nav. */
  maxWideContentWidth: 1600,
  tabBarHeight: 68,
} as const;
