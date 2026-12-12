import { Check } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { itemByline } from '@/components/media/kind-meta';
import { Poster } from '@/components/media/poster';
import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { COLORS, MOTION, PALETTE, SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import type { FieldInputProps } from './form-field';

type PosterPickerInputProps = FieldInputProps<string[]> & {
  items: MediaItem[];
  columns?: number;
  width: number;
  /** One pick only: tapping another poster replaces the choice. */
  single?: boolean;
};

/** A grid of covers to tick. Used for starter picks, adding to a playlist and logging a title. */
export const PosterPickerInput = ({ value = [], onChange, items, columns = 3, width, single = false, disabled }: PosterPickerInputProps): ReactElement => {
  const posterWidth = Math.floor((width - SPACING.md * (columns - 1)) / columns);

  const toggle = (id: string): void => {
    if (single) {
      onChange?.([id]);

      return;
    }

    onChange?.(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  };

  return (
    <View style={styles.grid}>
      {items.map((item) => {
        const selected = value.includes(item.id);

        return (
          <PressableScale
            pressScale={MOTION.press.scale.card}
            key={item.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected, disabled }}
            accessibilityLabel={`${item.title}, ${itemByline(item)}`}
            disabled={disabled}
            onPress={() => toggle(item.id)}
            style={({ pressed }) => [{ width: posterWidth }, pressed && styles.pressed]}
          >
            <View style={[styles.frame, selected && styles.frameSelected]}>
              <Poster item={item} width={posterWidth - 6} />
              {selected ? (
                <View style={styles.tick}>
                  <Check size={16} color={PALETTE.white} strokeWidth={3} />
                </View>
              ) : null}
            </View>
            <AppText variant="caption" numberOfLines={2} style={styles.caption}>
              {item.title}
            </AppText>
            <AppText variant="caption" color={COLORS.text.muted} numberOfLines={1}>
              {item.year}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  frame: { borderRadius: SIZES.radius.md, borderWidth: 3, borderColor: 'transparent', overflow: 'hidden' },
  frameSelected: { borderColor: COLORS.action.positive },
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
