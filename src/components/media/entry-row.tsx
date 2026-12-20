import { X } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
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
};

export const EntryRow = ({ entry, onPress, onRemove, removing = false }: EntryRowProps): ReactElement => {
  const meta = KIND_META[entry.item.kind];
  const Icon = meta.icon;
  const isUnwatched = entry.status === 'unwatched';

  return (
    <View style={[styles.row, onRemove ? styles.withRemove : null]}>
      <PressableScale
        pressScale={MOTION.press.scale.card}
        accessibilityRole="button"
        accessibilityLabel={`${entry.item.title}, ${meta.label}, ${statusLabel(entry.status, entry.item.kind)}`}
        onPress={onPress}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <Poster item={entry.item} width={56} showTitle={false} />
        <View style={styles.body}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {entry.item.title}
          </AppText>
          <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
            {`${itemByline(entry.item)} · ${entry.item.year}`}
          </AppText>
          <View style={styles.meta}>
            <View style={[styles.kind, isUnwatched ? styles.unwatched : { backgroundColor: meta.color }]}>
              <Icon size={12} color={isUnwatched ? COLORS.text.secondary : COLORS.text.inverse} />
              <AppText variant="overline" color={isUnwatched ? COLORS.text.secondary : COLORS.text.inverse}>
                {statusLabel(entry.status, entry.item.kind)}
              </AppText>
            </View>
            {entry.rating > 0 ? <RatingStars value={entry.rating} size={12} /> : null}
          </View>
        </View>
      </PressableScale>
      {onRemove ? (
        <PressableScale
          pressScale={MOTION.press.scale.card}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${entry.item.title} from your library`}
          accessibilityState={{ busy: removing, disabled: removing }}
          disabled={removing}
          hitSlop={10}
          onPress={onRemove}
          style={styles.remove}
        >
          {removing ? <ActivityIndicator size="small" color={COLORS.text.muted} /> : <X size={16} color={COLORS.text.muted} />}
        </PressableScale>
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
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md },
  pressed: { opacity: 0.85 },
  remove: { width: 32, height: 32, borderRadius: SIZES.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg.chip },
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
  unwatched: { backgroundColor: COLORS.bg.chip, borderWidth: 1, borderColor: COLORS.border.subtle },
});
