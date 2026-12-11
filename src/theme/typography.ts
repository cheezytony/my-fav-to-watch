import { Platform, type TextStyle } from 'react-native';

/**
 * Web loads Fredoka and Plus Jakarta Sans from Google Fonts by family name and weight.
 * Native loads one font file per weight through expo-font, so each weight has its own name.
 */
const isWeb = Platform.OS === 'web';

export const FONTS = {
  display: isWeb ? 'Fredoka, "Plus Jakarta Sans", system-ui, sans-serif' : 'Fredoka_600SemiBold',
  displayBold: isWeb ? 'Fredoka, "Plus Jakarta Sans", system-ui, sans-serif' : 'Fredoka_700Bold',
  body: isWeb ? '"Plus Jakarta Sans", system-ui, sans-serif' : 'PlusJakartaSans_400Regular',
  bodyMedium: isWeb ? '"Plus Jakarta Sans", system-ui, sans-serif' : 'PlusJakartaSans_500Medium',
  bodyBold: isWeb ? '"Plus Jakarta Sans", system-ui, sans-serif' : 'PlusJakartaSans_700Bold',
} as const;

const weight = (value: TextStyle['fontWeight']): Pick<TextStyle, 'fontWeight'> =>
  isWeb ? { fontWeight: value } : {};

export const TYPOGRAPHY = {
  hero: { fontFamily: FONTS.displayBold, fontSize: 40, lineHeight: 42, ...weight('700') },
  title: { fontFamily: FONTS.displayBold, fontSize: 30, lineHeight: 34, ...weight('700') },
  heading: { fontFamily: FONTS.display, fontSize: 22, lineHeight: 26, ...weight('600') },
  subheading: { fontFamily: FONTS.display, fontSize: 18, lineHeight: 22, ...weight('600') },
  body: { fontFamily: FONTS.body, fontSize: 16, lineHeight: 23, ...weight('400') },
  bodyStrong: { fontFamily: FONTS.bodyBold, fontSize: 16, lineHeight: 23, ...weight('700') },
  label: { fontFamily: FONTS.bodyMedium, fontSize: 14, lineHeight: 19, ...weight('500') },
  caption: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 17, ...weight('400') },
  button: { fontFamily: FONTS.bodyBold, fontSize: 16, lineHeight: 20, ...weight('700') },
  overline: { fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 16, ...weight('700') },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof TYPOGRAPHY;
