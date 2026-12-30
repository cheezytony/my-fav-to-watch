import type { ReactElement } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { dropLabel, type DropTarget } from '@/features/schedule/drag';
import { COLORS, SIZES, SPACING } from '@/theme';

type DropGhostProps = {
  title: string;
  target: DropTarget;
  /** Where it sits: absolute in a time column, or in a month day. */
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
};

/** Where a dragged watch would land if let go now, or why it can't. */
export const DropGhost = ({ title, target, style, compact = false }: DropGhostProps): ReactElement => {
  const label = target.past ? 'Can’t move into the past' : dropLabel(target.startsAt);

  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityLabel={target.past ? label : `Drop ${title} at ${label}`}
      style={[styles.ghost, target.past && styles.refused, style]}
    >
      {compact ? null : (
        <AppText variant="caption" color={COLORS.text.primary} numberOfLines={1} style={styles.title}>
          {title}
        </AppText>
      )}
      <AppText variant="caption" color={target.past ? COLORS.text.muted : COLORS.text.primary} numberOfLines={1} style={styles.time}>
        {label}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  ghost: {
    borderRadius: SIZES.radius.sm - 4,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.action.activeAlt,
    backgroundColor: COLORS.bg.glassStrong,
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  refused: { borderColor: COLORS.border.glass, opacity: 0.8 },
  title: { fontWeight: '700' },
  time: { fontSize: 11, lineHeight: 14 },
});
