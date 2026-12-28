import type { ReactElement } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { useColors } from '@/context/tone-context';
import { TYPOGRAPHY, type TypographyVariant } from '@/theme';

type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: string;
  align?: TextStyle['textAlign'];
};

export const AppText = ({ variant = 'body', color, align, style, ...rest }: AppTextProps): ReactElement => {
  const colors = useColors();

  return <Text {...rest} style={[TYPOGRAPHY[variant], { color: color ?? colors.text.primary }, align ? { textAlign: align } : null, style]} />;
};
