import { ListChecks } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AutoSize } from '@/components/motion/auto-size';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { MAX_PICKS } from '@/features/catalog/picks';
import type { Selection } from '@/hooks/use-selection';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import { PickedStrip } from './picked-strip';

/**
 * Starts picking rows in a list, or ends it. Ending lets the picks go. Its width glides between Select and
 * Done, so a search field beside it grows and shrinks smoothly.
 */
export const SelectToggle = <T,>({ selection, what = 'titles' }: { selection: Selection<T>; what?: string }): ReactElement => (
  <AutoSize axis="width" fill>
    {(stretched) => (
      <Button
        label={selection.selecting ? 'Done' : 'Select'}
        tone={selection.selecting ? 'negative' : 'light'}
        size="md"
        fullWidth={stretched}
        icon={selection.selecting ? undefined : <ListChecks size={18} color={COLORS.text.primary} />}
        accessibilityLabel={selection.selecting ? `Done picking ${what}` : `Pick several ${what}`}
        onPress={() => selection.setSelecting(!selection.selecting)}
      />
    )}
  </AutoSize>
);

/** While picking: picks every row shown, or lets them all go. Slides in and out, and glides between its labels. */
export const SelectAllToggle = <T,>({ selection, rows }: { selection: Selection<T>; rows: readonly T[] }): ReactElement => {
  const shown = selection.selecting && rows.length >= 2;
  const every = shown && selection.allPicked(rows);

  return (
    <AutoSize axis="width" fill>
      {(stretched) =>
        shown ? (
          <Button
            label={every ? 'Unselect all' : `Select all ${rows.length}`}
            tone="ghost"
            size="md"
            fullWidth={stretched}
            disabled={!every && selection.full}
            onPress={() => selection.toggleAll(rows)}
          />
        ) : null
      }
    </AutoSize>
  );
};

type SelectionBarProps = {
  /** The picked titles, in the order picked. */
  items: MediaItem[];
  /** Lets a title go by its catalog id. */
  onRemove: (itemId: string) => void;
  onClear: () => void;
  /** The buttons that act on every pick. */
  children: ReactNode;
};

/**
 * Under a list while picking: the picked titles in a row that scrolls sideways, and the buttons that
 * act on all of them.
 */
export const SelectionBar = ({ items, onRemove, onClear, children }: SelectionBarProps): ReactElement => (
  <GlassSurface strong style={styles.bar}>
    {items.length === 0 ? (
      <AppText variant="caption" color={COLORS.text.secondary} align="center" accessibilityLiveRegion="polite">
        {`Tap titles to pick them, up to ${MAX_PICKS}.`}
      </AppText>
    ) : (
      <>
        <PickedStrip items={items} count={items.length} max={MAX_PICKS} onRemove={onRemove} onClear={onClear} />
        <View style={styles.actions}>{children}</View>
      </>
    )}
  </GlassSurface>
);

/** One button in the bar, sharing a row with the others. */
export const SelectionAction = ({ children }: { children: ReactNode }): ReactElement => <View style={styles.action}>{children}</View>;

const styles = StyleSheet.create({
  bar: { borderRadius: SIZES.radius.lg, padding: SPACING.md, gap: SPACING.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  action: { flexGrow: 1, flexBasis: '45%' },
});
