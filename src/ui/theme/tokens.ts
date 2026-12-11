// Design tokens. Components must take every color, radius, spacing and font from here.

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  /** Horizontal screen padding. */
  screen: 16,
} as const;

export const radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 26,
  pill: 999,
} as const;

export const fonts = {
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

export type FontWeight = keyof typeof fonts;

/** Text styles: size, line height, weight, letter spacing. */
export const typography = {
  display: { size: 30, line: 36, weight: 'extrabold', tracking: -0.6 },
  title: { size: 26, line: 32, weight: 'extrabold', tracking: -0.5 },
  heading: { size: 19, line: 24, weight: 'bold', tracking: -0.2 },
  stat: { size: 24, line: 30, weight: 'extrabold', tracking: -0.3 },
  bodyStrong: { size: 15.5, line: 21, weight: 'bold', tracking: -0.1 },
  body: { size: 15, line: 21, weight: 'medium', tracking: 0 },
  button: { size: 16, line: 20, weight: 'extrabold', tracking: 0 },
  label: { size: 13.5, line: 18, weight: 'medium', tracking: 0 },
  labelStrong: { size: 13.5, line: 18, weight: 'bold', tracking: 0 },
  caption: { size: 12, line: 16, weight: 'medium', tracking: 0 },
  tab: { size: 11.5, line: 14, weight: 'semibold', tracking: 0 },
  /** Dense data tables (manager screens). */
  cell: { size: 12.5, line: 16, weight: 'medium', tracking: 0 },
  cellStrong: { size: 12.5, line: 16, weight: 'bold', tracking: 0 },
  cellHeader: { size: 10.5, line: 14, weight: 'bold', tracking: 0.2 },
} as const satisfies Record<string, { size: number; line: number; weight: FontWeight; tracking: number }>;

export type TypographyVariant = keyof typeof typography;

export const sizes = {
  buttonHeight: 52,
  buttonHeightSm: 38,
  iconButton: 44,
  avatarSm: 40,
  avatarMd: 44,
  avatarLg: 76,
  ovrRing: 60,
  tabBarHeight: 64,
  icon: 22,
  iconSm: 18,
  inputHeight: 50,
  progressHeight: 6,
  sliderTrack: 6,
  sliderThumb: 20,
  checkbox: 24,
  /** Dense table rows. */
  tableRow: 34,
  tableHeader: 30,
  tableNameCol: 140,
} as const;

export interface ShadowToken {
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius: number;
  shadowOffset: { width: number; height: number };
  elevation: number;
}

export interface RatingColors {
  bg: string;
  fg: string;
}

export interface ThemeColors {
  background: string;
  card: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  accent: string;
  accentPressed: string;
  onAccent: string;
  /** Dark hero block (Weekly hub summary, big avatars). */
  hero: string;
  onHero: string;
  onHeroMuted: string;
  link: string;
  positive: string;
  negative: string;
  warning: string;
  /** Neutral fills: avatar circles, chips, segmented track. */
  fill: string;
  fillStrong: string;
  segmentActive: string;
  /** Filter pill (selected). */
  pillActive: string;
  onPillActive: string;
  pillActiveBorder: string;
  /** Subtle tinted surfaces. */
  tintRed: string;
  tintBlue: string;
  tintBlueBorder: string;
  iconRed: string;
  iconBlue: string;
  /** Personality / meter bar colors. */
  barOrange: string;
  barBlue: string;
  barGreen: string;
  barRed: string;
  track: string;
  overlay: string;
  rating: { high: RatingColors; good: RatingColors; mid: RatingColors; low: RatingColors };
  badgeDanger: RatingColors;
  statusBar: 'light' | 'dark';
}

export const lightColors: ThemeColors = {
  background: '#F4F6FA',
  card: '#FFFFFF',
  text: '#0E1726',
  textSecondary: '#5B6779',
  textMuted: '#8A94A6',
  border: '#E3E8EF',
  accent: '#E5223D',
  accentPressed: '#C81B33',
  onAccent: '#FFFFFF',
  hero: '#111A2E',
  onHero: '#FFFFFF',
  onHeroMuted: '#B7C0D1',
  link: '#2F6BE0',
  positive: '#2E8B47',
  negative: '#C8283B',
  warning: '#B86A00',
  fill: '#EEF1F5',
  fillStrong: '#E6EAF0',
  segmentActive: '#FFFFFF',
  pillActive: '#111A2E',
  onPillActive: '#FFFFFF',
  pillActiveBorder: '#111A2E',
  tintRed: '#FCE8EA',
  tintBlue: '#EAF1FD',
  tintBlueBorder: '#EAF1FD',
  iconRed: '#E5223D',
  iconBlue: '#2F6BE0',
  barOrange: '#EFA43A',
  barBlue: '#4A7BE0',
  barGreen: '#5CC86A',
  barRed: '#E5223D',
  track: '#EEF1F5',
  overlay: 'rgba(14,23,38,0.45)',
  rating: {
    high: { bg: '#E2F5E7', fg: '#1E7A3C' },
    good: { bg: '#EEF7D8', fg: '#4B7A10' },
    mid: { bg: '#FDF2D2', fg: '#8A6200' },
    low: { bg: '#FDE4E6', fg: '#B4182D' },
  },
  badgeDanger: { bg: '#FCE4E6', fg: '#C21D34' },
  statusBar: 'dark',
};

export const darkColors: ThemeColors = {
  background: '#0B0F17',
  card: '#151B26',
  text: '#EEF2F8',
  textSecondary: '#98A3B3',
  textMuted: '#6B7686',
  border: '#252E3D',
  accent: '#E5223D',
  accentPressed: '#C81B33',
  onAccent: '#FFFFFF',
  hero: '#1A2540',
  onHero: '#FFFFFF',
  onHeroMuted: '#AEB9CC',
  link: '#5B8CFF',
  positive: '#5FD98A',
  negative: '#FF6B7D',
  warning: '#F2C14E',
  fill: '#1E2533',
  fillStrong: '#1A2540',
  segmentActive: '#0B0F17',
  pillActive: '#1A2540',
  onPillActive: '#EEF2F8',
  pillActiveBorder: '#2A3858',
  tintRed: '#3A1A21',
  tintBlue: '#1A2540',
  tintBlueBorder: '#1A2540',
  iconRed: '#FF5C70',
  iconBlue: '#5B8CFF',
  barOrange: '#F0A23A',
  barBlue: '#4A7BE0',
  barGreen: '#56C46A',
  barRed: '#E5223D',
  track: '#232B3A',
  overlay: 'rgba(0,0,0,0.6)',
  rating: {
    high: { bg: '#15301F', fg: '#5FD98A' },
    good: { bg: '#263212', fg: '#B5E35A' },
    mid: { bg: '#332A10', fg: '#F2C14E' },
    low: { bg: '#3A161C', fg: '#FF6B7D' },
  },
  badgeDanger: { bg: '#3A161C', fg: '#FF6B7D' },
  statusBar: 'light',
};

export const shadows = {
  light: {
    card: { shadowColor: '#0E1726', shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
    floating: { shadowColor: '#0E1726', shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  },
  dark: {
    card: { shadowColor: '#000000', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 }, elevation: 0 },
    floating: { shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  },
} satisfies Record<string, Record<string, ShadowToken>>;

/** Rating thresholds for colored badges. */
export const ratingTiers = { high: 78, good: 70, mid: 62 } as const;

export const motion = {
  fast: 120,
  normal: 220,
  slow: 360,
} as const;

export interface Theme {
  mode: 'light' | 'dark';
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  fonts: typeof fonts;
  typography: typeof typography;
  sizes: typeof sizes;
  shadows: (typeof shadows)['light'];
  motion: typeof motion;
}

export const lightTheme: Theme = { mode: 'light', colors: lightColors, spacing, radii, fonts, typography, sizes, shadows: shadows.light, motion };
export const darkTheme: Theme = { mode: 'dark', colors: darkColors, spacing, radii, fonts, typography, sizes, shadows: shadows.dark, motion };
