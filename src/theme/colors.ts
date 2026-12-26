export const PALETTE = {
  ink: '#1D1424',
  inkSoft: '#4E4458',
  muted: '#8A7F95',
  line: 'rgba(29, 20, 36, 0.08)',
  white: '#FFFFFF',
  black: '#121014',
  orange: '#FF7A1A',
  redOrange: '#FF4D2E',
  yellow: '#FFC21A',
  green: '#18A957',
  greenDeep: '#0E8443',
  rose: '#FF8FAB',
  blush: '#FFD6E0',
  peach: '#FFE3C7',
  butter: '#FFF2B8',
  lilac: '#E6DAFF',
  lavender: '#B49BFF',
  mint: '#D3F3E2',
  sage: '#8ED7B0',
  sky: '#CDE8FF',
  danger: '#E5372B',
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

export const COLORS = {
  service: SERVICE,
  bg: {
    base: '#FFF7F1',
    surface: PALETTE.white,
    surfaceSoft: 'rgba(255, 255, 255, 0.72)',
    glass: 'rgba(255, 255, 255, 0.55)',
    glassStrong: 'rgba(255, 255, 255, 0.82)',
    /** Sheets stay near solid so their text reads clearly whatever sits behind them. */
    sheet: 'rgba(255, 250, 246, 0.97)',
    scrim: 'rgba(29, 20, 36, 0.38)',
    chip: 'rgba(29, 20, 36, 0.06)',
    /** Placeholder blocks that stand in for content while it loads. */
    skeleton: 'rgba(29, 20, 36, 0.09)',
  },
  text: {
    primary: PALETTE.ink,
    secondary: PALETTE.inkSoft,
    muted: PALETTE.muted,
    inverse: PALETTE.white,
    accent: PALETTE.redOrange,
  },
  action: {
    positive: PALETTE.green,
    positivePressed: PALETTE.greenDeep,
    negative: PALETTE.black,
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
    album: PALETTE.green,
    track: PALETTE.orange,
  },
} as const;

/** Background gradients: start, middle, end. */
export const GRADIENTS = {
  sunrise: [PALETTE.redOrange, PALETTE.orange, PALETTE.yellow],
  ember: ['#FF3D2E', '#FF6B3D', '#FF9A3C'],
  marigold: ['#FF9A1A', '#FFC21A', '#FFE27A'],
  petal: ['#FFE3EC', '#FFF1E4', '#FFF8D9'],
  meadow: ['#E8FBEF', '#FFF6E4', '#FFE3EC'],
  dusk: ['#EFE6FF', '#FFE6EF', '#FFF1DD'],
  positive: ['#22C06A', '#18A957', '#0E8443'],
} as const;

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
