import { LinearGradient } from 'expo-linear-gradient';
import { Globe, Lock } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { COLORS, PALETTE, SIZES, SPACING } from '@/theme';
import type { Visibility } from '@/types';

type DetailHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  visibility: Visibility;
  palette: [string, string];
  footer?: ReactNode;
};

/** The big coloured card at the top of a playlist or group. */
export const DetailHero = ({ eyebrow, title, description, visibility, palette, footer }: DetailHeroProps): ReactElement => {
  const VisibilityIcon = visibility === 'public' ? Globe : Lock;

  return (
    <LinearGradient colors={[palette[0], palette[1], PALETTE.yellow]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
      <View style={styles.top}>
        <AppText variant="overline" color={COLORS.text.onColor}>
          {eyebrow.toUpperCase()}
        </AppText>
        <View style={styles.badge}>
          <VisibilityIcon size={13} color={PALETTE.ink} />
          <AppText variant="caption" color={PALETTE.ink}>{visibility === 'public' ? 'Public' : 'Private'}</AppText>
        </View>
      </View>
      <AppText variant="title" color={COLORS.text.onColor} accessibilityRole="header">
        {title}
      </AppText>
      {description ? (
        <AppText variant="body" color="rgba(255,255,255,0.92)">
          {description}
        </AppText>
      ) : null}
      {footer}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  hero: { borderRadius: SIZES.radius.xl, padding: SPACING.xl, gap: SPACING.sm, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xxs,
    borderRadius: SIZES.radius.pill,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
});
