import type { ReactElement } from 'react';
import { type DimensionValue, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PickMark } from '@/components/ui/pick-mark';
import { PressableScale } from '@/components/ui/pressable-scale';
import { RemoveButton } from '@/components/ui/remove-button';
import { addedLabel } from '@/features/library/added-label';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { LibraryEntry } from '@/types';
import { badgeMeta, itemByline, statusLabel } from './kind-meta';
import { Poster } from './poster';
import { RatingStars } from './rating-stars';

type LibraryTableProps = {
  entries: LibraryEntry[];
  onOpen: (entry: LibraryEntry) => void;
  onRemove: (entry: LibraryEntry) => void;
  removingId?: string | null;
  /** The entry open in the side panel, which the table marks. */
  activeId?: string | null;
  /** Adds the Genre and Added columns, for the largest screens with no side panel open. */
  wideColumns?: boolean;
  /** While picking rows: whether a row is picked, and how to pick it or let it go. */
  pick?: { isPicked: (entry: LibraryEntry) => boolean; onToggle: (entry: LibraryEntry) => void; full: boolean };
};

type Column = 'title' | 'type' | 'status' | 'rating' | 'genre' | 'added';

const NARROW_COLUMNS: Record<Exclude<Column, 'genre' | 'added'>, DimensionValue> = { title: '46%', type: '11%', status: '15%', rating: '20%' };
const WIDE_COLUMNS: Record<Column, DimensionValue> = { title: '40%', type: '11%', status: '15%', rating: '15%', genre: '12%', added: '9%' };

const HEADINGS: Record<Column, string> = { title: 'Title', type: 'Type', status: 'Status', rating: 'Your rating', genre: 'Genre', added: 'Added' };

const POSTER_WIDTH = 36;

/**
 * The library as a table, for laptops and bigger screens: one row a title, with its type, status, your
 * rating and, on the largest screens, its genre and when it was added. A row opens the title; the
 * cross at its end takes it off the shelf.
 */
export const LibraryTable = ({ entries, onOpen, onRemove, removingId = null, activeId = null, wideColumns = false, pick }: LibraryTableProps): ReactElement => {
  const widths: Partial<Record<Column, DimensionValue>> = wideColumns ? WIDE_COLUMNS : NARROW_COLUMNS;
  const columns = Object.keys(widths) as Column[];

  return (
    <GlassSurface style={styles.table}>
      <View style={styles.headRow} accessibilityLabel="Your library">
        {columns.map((column) => (
          <View key={column} style={[styles.cell, { width: widths[column] }]}>
            <AppText variant="overline" color={COLORS.text.muted}>
              {HEADINGS[column]}
            </AppText>
          </View>
        ))}
      </View>
      {entries.map((entry) => {
        const meta = badgeMeta(entry.item);
        const status = statusLabel(entry.status, entry.item.kind);
        const picked = pick?.isPicked(entry) ?? false;
        const blocked = Boolean(pick?.full) && !picked;
        const active = entry.id === activeId;

        return (
          <View key={entry.id} style={[styles.row, active && styles.active]}>
            <PressableScale
              pressScale={1}
              accessibilityRole={pick ? 'checkbox' : 'button'}
              accessibilityState={pick ? { checked: picked, disabled: blocked } : { selected: active }}
              accessibilityLabel={`${entry.item.title}, ${meta.label}, ${status}`}
              disabled={blocked}
              onPress={() => (pick ? pick.onToggle(entry) : onOpen(entry))}
              style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
            >
              <View style={[styles.cell, styles.titleCell, { width: widths.title }]}>
                {pick ? <PickMark picked={picked} blocked={Boolean(pick.full)} /> : null}
                <Poster item={entry.item} width={POSTER_WIDTH} showTitle={false} />
                <View style={styles.titleText}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {entry.item.title}
                  </AppText>
                  <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
                    {`${itemByline(entry.item)} · ${entry.item.year}`}
                  </AppText>
                </View>
              </View>
              <View style={[styles.cell, { width: widths.type }]}>
                <View style={styles.kind}>
                  <View style={[styles.dot, { backgroundColor: meta.color }]} />
                  <AppText variant="label" numberOfLines={1}>
                    {meta.label}
                  </AppText>
                </View>
              </View>
              <View style={[styles.cell, { width: widths.status }]}>
                <View style={[styles.pill, entry.status === 'unwatched' ? styles.pillQuiet : styles.pillSolid]}>
                  <AppText variant="overline" color={entry.status === 'unwatched' ? COLORS.text.secondary : COLORS.text.primary} numberOfLines={1}>
                    {status}
                  </AppText>
                </View>
              </View>
              <View style={[styles.cell, { width: widths.rating }]}>
                {entry.rating > 0 ? (
                  <RatingStars value={entry.rating} size={15} />
                ) : (
                  <AppText variant="caption" color={COLORS.text.secondary}>
                    Not rated
                  </AppText>
                )}
              </View>
              {widths.genre ? (
                <View style={[styles.cell, { width: widths.genre }]}>
                  <AppText variant="label" color={COLORS.text.secondary} numberOfLines={1}>
                    {entry.item.genres[0] ?? ''}
                  </AppText>
                </View>
              ) : null}
              {widths.added ? (
                <View style={[styles.cell, { width: widths.added }]}>
                  <AppText variant="label" color={COLORS.text.secondary} numberOfLines={1}>
                    {addedLabel(entry.addedAt)}
                  </AppText>
                </View>
              ) : null}
            </PressableScale>
            {pick ? (
              <View style={styles.removeSlot} />
            ) : (
              <RemoveButton accessibilityLabel={`Remove ${entry.item.title} from your library`} busy={removingId === entry.id} onPress={() => onRemove(entry)} />
            )}
          </View>
        );
      })}
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  table: { borderRadius: 36, overflow: 'hidden', paddingBottom: SPACING.sm },
  headRow: { flexDirection: 'row', paddingRight: SPACING.lg + SIZES.removeButton, paddingTop: SPACING.sm },
  removeSlot: { width: SIZES.removeButton },
  cell: { paddingHorizontal: 14, paddingVertical: SPACING.md, justifyContent: 'center', minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: SPACING.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  active: { backgroundColor: COLORS.bg.selected },
  pressed: { opacity: 0.85 },
  titleCell: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: SPACING.md, paddingVertical: SPACING.sm },
  titleText: { flex: 1, minWidth: 0, gap: 2 },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: SIZES.radius.pill },
  pill: { alignSelf: 'flex-start', paddingHorizontal: SPACING.sm, paddingVertical: 3, borderRadius: SIZES.radius.pill },
  pillSolid: { backgroundColor: COLORS.bg.chip },
  pillQuiet: { borderWidth: 1, borderColor: COLORS.border.subtle },
});
