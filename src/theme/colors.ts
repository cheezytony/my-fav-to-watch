export const PALETTE = {
  ink: '#1D1424',
  inkSoft: '#4E4458',
  muted: '#6B5F73',
  line: 'rgba(29, 20, 36, 0.08)',
  white: '#FFFFFF',
  black: '#121014',
  orange: '#FF7A1A',
  redOrange: '#FF4D2E',
  emberLight: '#FF6A4D',
  emberDeep: '#C8341A',
  yellow: '#FFC21A',
  green: '#18A957',
  greenDeep: '#0E8443',
  rose: '#FF8FAB',
  wine: '#9F1D3A',
  blush: '#FFD6E0',
  peach: '#FFE3C7',
  butter: '#FFF2B8',
  lilac: '#E6DAFF',
  lavender: '#B49BFF',
  mint: '#D3F3E2',
  sage: '#8ED7B0',
  sky: '#CDE8FF',
  danger: '#E5372B',
  dangerSoft: '#FF8A7A',
  cream: '#FFF7F1',
  creamSoft: '#DCCFD6',
  creamMuted: '#C2B3BE',
  plum: '#1A1220',
  plumDeep: '#140E17',
  focus: '#FFE2A8',
} as const;

/** Music apps' own colours, for the dot beside each link. */
const SERVICE: Record<string, string> = {
  spotify: '#1DB954',
  appleMusic: '#FA243C',
  youtubeMusic: '#FF0000',
  youtube: '#FF0000',
  boomplay: '#1A5EFF',
  audiomack: '#FFA200',
  deezer: '#A238FF',
  tidal: '#000000',
  amazonMusic: '#25D1DA',
  soundcloud: '#FF5500',
  anghami: '#6B2AD6',
};

export type ColorScheme = {
  service: Record<string, string>;
  bg: {
    base: string;
    surface: string;
    surfaceSoft: string;
    glass: string;
    glassStrong: string;
    sheet: string;
    scrim: string;
    chip: string;
    /** Inputs, light buttons and other controls that sit on a surface. */
    control: string;
    /** Placeholder blocks that stand in for content while it loads. */
    skeleton: string;
    /** The row whose details are open beside a list, as in the library table. */
    selected: string;
  };
  text: {
    primary: string;
    secondary: string;
    muted: string;
    /** Text on a cream or ember fill: selected chips, the active tab, primary icon buttons. */
    inverse: string;
    /** Text on a saturated fill or an image: green buttons, covers, avatars. Always white. */
    onColor: string;
    accent: string;
  };
  action: {
    positive: string;
    positivePressed: string;
    /** Cream pill in the dark app, black pill in onboarding. */
    negative: string;
    onNegative: string;
    active: string;
    activeAlt: string;
    highlight: string;
    danger: string;
  };
  border: {
    subtle: string;
    glass: string;
    focus: string;
    error: string;
  };
  kind: { movie: string; show: string; anime: string; album: string; track: string; onKind: string };
};

/** The cream onboarding look: dark ink on cream cards over the sunrise meshes. */
export const LIGHT_COLORS: ColorScheme = {
  service: SERVICE,
  bg: {
    base: PALETTE.cream,
    surface: PALETTE.white,
    surfaceSoft: 'rgba(255, 255, 255, 0.72)',
    glass: 'rgba(255, 255, 255, 0.55)',
    glassStrong: 'rgba(255, 255, 255, 0.82)',
    /** Sheets stay near solid so their text reads clearly whatever sits behind them. */
    sheet: 'rgba(255, 250, 246, 0.97)',
    scrim: 'rgba(29, 20, 36, 0.38)',
    chip: 'rgba(29, 20, 36, 0.06)',
    control: PALETTE.white,
    skeleton: 'rgba(29, 20, 36, 0.09)',
    selected: 'rgba(255, 106, 77, 0.12)',
  },
  text: {
    primary: PALETTE.ink,
    secondary: PALETTE.inkSoft,
    muted: PALETTE.muted,
    inverse: PALETTE.white,
    onColor: PALETTE.white,
    accent: PALETTE.redOrange,
  },
  action: {
    positive: PALETTE.green,
    positivePressed: PALETTE.greenDeep,
    negative: PALETTE.black,
    onNegative: PALETTE.white,
    active: PALETTE.orange,
    activeAlt: PALETTE.redOrange,
    highlight: PALETTE.yellow,
    danger: PALETTE.danger,
  },
  border: {
    subtle: PALETTE.line,
    glass: 'rgba(255, 255, 255, 0.7)',
    focus: PALETTE.orange,
    error: PALETTE.danger,
  },
  kind: {
    movie: PALETTE.redOrange,
    show: PALETTE.lavender,
    anime: PALETTE.wine,
    album: PALETTE.green,
    track: PALETTE.orange,
    onKind: PALETTE.white,
  },
};

/**
 * Sunrise Reel dark: cream text on smoked plum glass over a plum night gradient,
 * ember for the bright call to action, white text on a deeper green that keeps 4.5:1.
 */
export const DARK_COLORS: ColorScheme = {
  service: SERVICE,
  bg: {
    base: PALETTE.plum,
    surface: 'rgba(38, 26, 40, 0.72)',
    surfaceSoft: 'rgba(38, 26, 40, 0.55)',
    glass: 'rgba(38, 26, 40, 0.55)',
    glassStrong: 'rgba(34, 22, 36, 0.88)',
    sheet: 'rgba(34, 22, 36, 0.97)',
    scrim: 'rgba(0, 0, 0, 0.5)',
    chip: 'rgba(255, 236, 222, 0.08)',
    control: 'rgba(255, 236, 222, 0.07)',
    skeleton: 'rgba(255, 236, 222, 0.10)',
    selected: 'rgba(255, 106, 77, 0.16)',
  },
  text: {
    primary: PALETTE.cream,
    secondary: PALETTE.creamSoft,
    muted: PALETTE.creamMuted,
    inverse: PALETTE.plum,
    onColor: PALETTE.white,
    accent: PALETTE.emberLight,
  },
  action: {
    positive: PALETTE.greenDeep,
    positivePressed: '#0B6E38',
    negative: PALETTE.cream,
    onNegative: PALETTE.plum,
    active: PALETTE.emberLight,
    activeAlt: PALETTE.redOrange,
    highlight: PALETTE.yellow,
    danger: PALETTE.dangerSoft,
  },
  border: {
    subtle: 'rgba(255, 236, 222, 0.12)',
    glass: 'rgba(255, 236, 222, 0.16)',
    focus: PALETTE.focus,
    error: PALETTE.dangerSoft,
  },
  kind: {
    movie: PALETTE.emberLight,
    show: PALETTE.rose,
    anime: PALETTE.sage,
    album: PALETTE.yellow,
    track: '#FF9A3C',
    onKind: PALETTE.plum,
  },
};

/** The app is dark by default. Onboarding switches to LIGHT_COLORS through the tone context. */
export const COLORS = DARK_COLORS;

/** Background gradients: start, middle, end (night has four stops). */
export const GRADIENTS = {
  sunrise: [PALETTE.redOrange, PALETTE.orange, PALETTE.yellow],
  ember: ['#FF3D2E', '#FF6B3D', '#FF9A3C'],
  marigold: ['#FF9A1A', '#FFC21A', '#FFE27A'],
  petal: ['#FFE3EC', '#FFF1E4', '#FFF8D9'],
  meadow: ['#E8FBEF', '#FFF6E4', '#FFE3EC'],
  dusk: ['#EFE6FF', '#FFE6EF', '#FFF1DD'],
  positive: ['#22C06A', '#18A957', '#0E8443'],
  night: ['#2A1622', PALETTE.plum, PALETTE.plumDeep, '#2A1712'],
} as const;

/** Where the night gradient's stops sit, matching the designs' 140 degree plum wash. */
export const NIGHT_STOPS = [0, 0.4, 0.68, 1] as const;

/** Blob colours for mesh backgrounds, from softest to boldest. */
export const MESH = {
  garden: ['#FFB4C6', '#FFD27A', '#B9A6FF', '#9FE3BE'],
  sunrise: ['#FF4D2E', '#FFC21A', '#FF8FAB', '#FF7A1A'],
  ember: ['#FF2E4D', '#FFB01A', '#FF7A59', '#FF4D2E'],
  marigold: ['#FFE27A', '#FF9A1A', '#FFB4C6', '#FFC21A'],
  bloom: ['#FFC2D4', '#E0D1FF', '#FFE0B2', '#C7F0DA'],
  lilac: ['#D9C9FF', '#FFC2D4', '#FFE7B8', '#B49BFF'],
  meadow: ['#BDF0D3', '#FFE7B8', '#FFC2D4', '#8ED7B0'],
} as const;

export type MeshName = keyof typeof MESH;
export type GradientName = keyof typeof GRADIENTS;

/** The same mesh names in the dark app: warm ember, wine, orange and rose shapes, kept faint behind the glass. */
export const NIGHT_MESH: Record<MeshName, readonly string[]> = {
  garden: [PALETTE.rose, PALETTE.wine, PALETTE.emberLight, PALETTE.yellow],
  sunrise: [PALETTE.redOrange, PALETTE.yellow, PALETTE.wine, PALETTE.orange],
  ember: [PALETTE.emberDeep, PALETTE.orange, PALETTE.wine, PALETTE.emberLight],
  marigold: [PALETTE.yellow, PALETTE.wine, PALETTE.orange, PALETTE.rose],
  bloom: [PALETTE.wine, PALETTE.emberLight, PALETTE.rose, PALETTE.orange],
  lilac: [PALETTE.rose, PALETTE.emberDeep, PALETTE.wine, PALETTE.yellow],
  meadow: [PALETTE.orange, PALETTE.wine, PALETTE.yellow, PALETTE.emberLight],
};
