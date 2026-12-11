import type { ReactElement } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { COLORS, TYPOGRAPHY, type TypographyVariant } from '@/theme';

type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: string;
  align?: TextStyle['textAlign'];
};

export const AppText = ({ variant = 'body', color = COLORS.text.primary, align, style, ...rest }: AppTextProps): ReactElement => (
  <Text {...rest} style={[TYPOGRAPHY[variant], { color }, align ? { textAlign: align } : null, style]} />
);
