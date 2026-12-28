import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { PickMark } from '@/components/ui/pick-mark';
import { PressableScale } from '@/components/ui/pressable-scale';
import { RemoveButton } from '@/components/ui/remove-button';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { LibraryEntry } from '@/types';
import { itemByline, KIND_META, statusLabel } from './kind-meta';
import { Poster } from './poster';
import { RatingStars } from './rating-stars';

type EntryRowProps = {
  entry: LibraryEntry;
  onPress?: () => void;
  /** Shows a remove button beside the row. The caller asks before removing. */
  onRemove?: () => void;
  removing?: boolean;
  /**
   * While the list is picking rows, tapping the row picks it or lets it go instead of opening it,
   * and a tick takes the remove button's place. `blocked` means no more can be picked.
   */
  pick?: { picked: boolean; onToggle: () => void; blocked?: boolean };
};

export const EntryRow = ({ entry, onPress, onRemove, removing = false, pick }: EntryRowProps): ReactElement => {
  const meta = KIND_META[entry.item.kind];
  const isUnwatched = entry.status === 'unwatched';
  const blocked = Boolean(pick?.blocked) && !pick?.picked;

  return (
    <View style={[styles.row, onRemove || pick ? styles.withRemove : null, pick?.picked && styles.picked]}>
      <PressableScale
        pressScale={MOTION.press.scale.card}
        accessibilityRole={pick ? 'checkbox' : 'button'}
        accessibilityState={pick ? { checked: pick.picked, disabled: blocked } : undefined}
        accessibilityHint={blocked ? 'You’ve picked the most one change takes.' : undefined}
        accessibilityLabel={`${entry.item.title}, ${meta.label}, ${statusLabel(entry.status, entry.item.kind)}`}
        disabled={blocked}
        onPress={pick ? pick.onToggle : onPress}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <Poster item={entry.item} width={52} showTitle={false} badge />
        <View style={styles.body}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {entry.item.title}
          </AppText>
          <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
            {`${itemByline(entry.item)} · ${entry.item.year}`}
          </AppText>
          <View style={styles.meta}>
            <View style={[styles.kind, isUnwatched ? styles.unwatched : styles.status]}>
              <AppText variant="overline" color={isUnwatched ? COLORS.text.secondary : COLORS.text.primary}>
                {statusLabel(entry.status, entry.item.kind)}
              </AppText>
            </View>
            {entry.rating > 0 ? <RatingStars value={entry.rating} size={12} /> : null}
          </View>
        </View>
      </PressableScale>
      {pick ? <PickMark picked={pick.picked} blocked={Boolean(pick.blocked)} /> : null}
      {onRemove && !pick ? (
        <RemoveButton accessibilityLabel={`Remove ${entry.item.title} from your library`} busy={removing} onPress={onRemove} />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: SIZES.radius.lg,
    backgroundColor: COLORS.bg.surfaceSoft,
    borderWidth: 1,
    borderColor: COLORS.border.glass,
  },
  withRemove: { paddingRight: SPACING.md },
  picked: { borderColor: COLORS.action.positive },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md },
  pressed: { opacity: 0.85 },
  body: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.xs },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: SIZES.radius.pill,
  },
  status: { backgroundColor: COLORS.bg.chip },
  unwatched: { borderWidth: 1, borderColor: COLORS.border.subtle },
});
