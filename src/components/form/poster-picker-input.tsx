import { Check } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { itemByline } from '@/components/media/kind-meta';
import { Poster } from '@/components/media/poster';
import { Stagger } from '@/components/motion/stagger';
import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useColors } from '@/context/tone-context';
import { COLORS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import type { FieldInputProps } from './form-field';

type PosterPickerInputProps = FieldInputProps<string[]> & {
  items: MediaItem[];
  columns?: number;
  width: number;
  /** One pick only: tapping another poster replaces the choice. */
  single?: boolean;
  /** Titles that can't be picked, such as ones already in the library. A picked one can still be let go. */
  lockedIds?: ReadonlySet<string>;
  /** The badge on a locked poster. */
  lockedLabel?: string;
  /** The most that can be picked; once reached, only picked posters can be pressed, to let one go. */
  max?: number;
};

/** A grid of covers to tick. Used for starter picks, adding to a playlist and logging a title. */
export const PosterPickerInput = ({
  value = [],
  onChange,
  items,
  columns = 3,
  width,
  single = false,
  disabled,
  lockedIds,
  lockedLabel = 'Added',
  max,
}: PosterPickerInputProps): ReactElement => {
  const colors = useColors();
  const posterWidth = Math.floor((width - SPACING.md * (columns - 1)) / columns);
  const full = !single && max !== undefined && value.length >= max;

  const toggle = (id: string): void => {
    if (single) {
      onChange?.([id]);

      return;
    }

    onChange?.(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  };

  return (
    <Stagger style={styles.grid} itemStyle={{ width: posterWidth }}>
      {items.map((item) => {
        const selected = value.includes(item.id);
        const locked = !selected && Boolean(lockedIds?.has(item.id));
        const blocked = !selected && !locked && full;

        return (
          <PressableScale
            pressScale={MOTION.press.scale.card}
            key={item.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected, disabled: disabled || locked || blocked }}
            accessibilityLabel={`${item.title}, ${itemByline(item)}${locked ? `, ${lockedLabel}` : ''}`}
            accessibilityHint={blocked ? `You’ve picked ${max ?? 0}, the most one add takes.` : undefined}
            disabled={disabled || locked || blocked}
            onPress={() => toggle(item.id)}
            style={({ pressed }) => [{ width: posterWidth }, pressed && styles.pressed]}
          >
            <View style={[styles.frame, selected && styles.frameSelected]}>
              <View style={locked || blocked ? styles.dimmed : undefined}>
                <Poster item={item} width={posterWidth - 6} />
              </View>
              {locked ? (
                <View style={styles.lockedBadge}>
                  <Check size={12} color={PALETTE.white} strokeWidth={3} />
                  <AppText variant="caption" color={PALETTE.white} numberOfLines={1} style={styles.lockedText}>
                    {lockedLabel}
                  </AppText>
                </View>
              ) : null}
              {selected ? (
                <View style={styles.tick}>
                  <Check size={16} color={PALETTE.white} strokeWidth={3} />
                </View>
              ) : null}
            </View>
            <AppText variant="caption" numberOfLines={2} style={styles.caption}>
              {item.title}
            </AppText>
            <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
              {item.year}
            </AppText>
          </PressableScale>
        );
      })}
    </Stagger>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  frame: { borderRadius: SIZES.radius.md, borderWidth: 3, borderColor: 'transparent', overflow: 'hidden' },
  frameSelected: { borderColor: COLORS.action.positive },
  dimmed: { opacity: 0.5 },
  lockedBadge: {
    position: 'absolute',
    left: SPACING.xs,
    right: SPACING.xs,
    bottom: SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xxs,
    paddingVertical: SPACING.xxs,
    borderRadius: SIZES.radius.sm,
    backgroundColor: COLORS.action.positive,
  },
  lockedText: { fontWeight: '600' },
  tick: {
    position: 'absolute',
    top: SPACING.xs,
    right: SPACING.xs,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.action.positive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: { marginTop: SPACING.xxs },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
