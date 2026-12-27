import { X } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Poster } from '@/components/media/poster';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useColors } from '@/context/tone-context';
import { pickCountLabel } from '@/features/catalog/picks';
import { MOTION, SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';

type PickedStripProps = {
  /** The picked titles, in the order picked. */
  items: MediaItem[];
  /** How many are picked, which can be more than `items` if a title is no longer in memory. */
  count: number;
  max: number;
  onRemove: (id: string) => void;
  onClear: () => void;
};

const THUMB_WIDTH = 56;

/**
 * Every picked title in one row that scrolls sideways, so a long pick across several searches and
 * pages stays in view without pushing the results down. Tapping a cover lets it go.
 */
export const PickedStrip = ({ items, count, max, onRemove, onClear }: PickedStripProps): ReactElement | null => {
  const colors = useColors();
  if (count === 0) {
    return null;
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <AppText variant="caption" color={count >= max ? colors.text.primary : colors.text.secondary} accessibilityLiveRegion="polite">
          {pickCountLabel(count, max)}
        </AppText>
        <Button label="Clear" tone="ghost" size="md" fullWidth={false} onPress={onClear} accessibilityLabel={`Clear all ${count} picks`} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {items.map((item) => (
          <PressableScale
            key={item.id}
            pressScale={MOTION.press.scale.card}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item.title} from your picks`}
            onPress={() => onRemove(item.id)}
          >
            <View>
              <Poster item={item} width={THUMB_WIDTH} />
              <View style={[styles.remove, { backgroundColor: colors.action.negative }]}>
                <X size={12} color={colors.action.onNegative} strokeWidth={3} />
              </View>
            </View>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: SPACING.xs },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  row: { gap: SPACING.sm, paddingVertical: SPACING.xxs },
  remove: {
    position: 'absolute',
    top: SPACING.xxs,
    right: SPACING.xxs,
    width: 20,
    height: 20,
    borderRadius: SIZES.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
