import { router } from 'expo-router';
import { ListChecks, ListPlus, Plus } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { rememberItems } from '@/api/item-memory';
import { AutoSize } from '@/components/motion/auto-size';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { joinItemIds, MAX_PICKS } from '@/features/catalog/picks';
import { addButtonLabel, addProgressLabel } from '@/features/library/add-entries';
import { quickAddManyMessages } from '@/features/library/quick-add';
import { addToPlaylistLabel } from '@/features/playlists/add-items';
import type { PagePicks } from '@/hooks/use-page-picks';
import { type QuickAddManyState, useQuickAddMany } from '@/hooks/use-quick-add-many';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import { statusLabel } from './kind-meta';
import { PickedStrip } from './picked-strip';

/** Starts picking titles on the page, or ends it. Picks stay after Done, until Clear. Its width glides between labels. */
export const SelectButton = ({ picks, label = 'Select' }: { picks: PagePicks; label?: string }): ReactElement => (
  <AutoSize axis="width" fill>
    {(stretched) => (
      <Button
        label={picks.selecting ? 'Done' : label}
        tone={picks.selecting ? 'negative' : 'light'}
        size="md"
        fullWidth={stretched}
        icon={picks.selecting ? undefined : <ListChecks size={18} color={COLORS.text.primary} />}
        accessibilityLabel={picks.selecting ? 'Done picking titles' : 'Pick several titles to add'}
        onPress={() => picks.setSelecting(!picks.selecting)}
      />
    )}
  </AutoSize>
);

/** Over a list while picking: picks every title in it, or lets them all go. Slides in and out beside the heading. */
export const PickAllButton = ({ picks, items, noun = 'all' }: { picks: PagePicks; items: readonly MediaItem[]; noun?: string }): ReactElement => {
  const shown = picks.selecting && items.length >= 2;
  const every = shown && picks.allPicked(items);

  return (
    <AutoSize axis="width" fill>
      {(stretched) =>
        shown ? (
          <Button
            label={every ? 'Unselect all' : `Select ${noun}`}
            tone="ghost"
            size="md"
            fullWidth={stretched}
            disabled={!every && picks.full}
            onPress={() => picks.toggleAll(items)}
          />
        ) : null
      }
    </AutoSize>
  );
};

/** How the added titles went in: "unwatched", "unheard", or both kinds named when they mix. */
const addedAsLabel = (state: QuickAddManyState): string => {
  if (state.kind !== 'done') {
    return '';
  }

  const labels = [...new Set(state.outcome.added.map((entry) => statusLabel(entry.status, entry.item.kind).toLowerCase()))];

  return labels.length === 1 ? (labels[0] ?? '') : 'not watched or heard yet';
};

/** The line under the pick bar's buttons: progress while a big add runs, then what happened. */
const LibraryAddLine = ({ state }: { state: QuickAddManyState }): ReactElement | null => {
  const progress = state.kind === 'adding' ? addProgressLabel(state.progress) : undefined;
  const messages = state.kind === 'done' ? quickAddManyMessages(state.outcome, addedAsLabel(state)) : undefined;

  if (!progress && !messages?.success && !messages?.error) {
    return null;
  }

  return (
    <View style={styles.lines} accessibilityLiveRegion="polite">
      {progress ? (
        <AppText variant="caption" color={COLORS.text.secondary} align="center">
          {progress}
        </AppText>
      ) : null}
      {messages?.success ? (
        <AppText variant="caption" color={COLORS.text.secondary} align="center">
          {messages.success}
        </AppText>
      ) : null}
      {messages?.error ? (
        <AppText variant="caption" color={COLORS.action.danger} align="center">
          {messages.error}
        </AppText>
      ) : null}
    </View>
  );
};

const openAddToPlaylist = (items: readonly MediaItem[]): void => {
  rememberItems([...items]);
  router.push({ pathname: '/sheets/pick-playlists/[itemId]', params: { itemId: joinItemIds(items.map((item) => item.id)) } });
};

/**
 * Under a browse page while picking: the picked titles in a row that scrolls sideways, and the
 * buttons that take them all to the library or to playlists. Add to library puts them in at once,
 * as not watched or heard yet; the picks stay, so the same titles can go to a playlist next.
 */
export const PickBar = ({ picks }: { picks: PagePicks }): ReactElement | null => {
  if (!picks.selecting && picks.picked.length === 0) {
    return null;
  }

  return <PickBarBody picks={picks} />;
};

/** Split out so the library add only lives while the bar shows. */
const PickBarBody = ({ picks }: { picks: PagePicks }): ReactElement => {
  const count = picks.picked.length;
  const library = useQuickAddMany(picks.picked);

  return (
    <GlassSurface strong style={styles.bar}>
      {count === 0 ? (
        <AppText variant="caption" color={COLORS.text.secondary} align="center" accessibilityLiveRegion="polite">
          {`Tap titles to pick them, up to ${MAX_PICKS}.`}
        </AppText>
      ) : (
        <>
          <PickedStrip items={[...picks.picked]} count={count} max={MAX_PICKS} onRemove={picks.remove} onClear={picks.clear} />
          <View style={styles.actions}>
            <Button
              label={addButtonLabel(count)}
              tone="positive"
              size="md"
              loading={library.state.kind === 'adding'}
              disabled={library.state.kind === 'held'}
              icon={<Plus size={18} color={COLORS.text.onColor} />}
              accessibilityLabel={count > 1 ? `Add ${count} picked titles to your library` : 'Add the picked title to your library'}
              onPress={library.add}
            />
            <Button
              label={addToPlaylistLabel(count)}
              tone="light"
              size="md"
              icon={<ListPlus size={18} color={COLORS.text.primary} />}
              onPress={() => openAddToPlaylist(picks.picked)}
            />
          </View>
          <LibraryAddLine state={library.state} />
        </>
      )}
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  bar: { borderRadius: SIZES.radius.lg, padding: SPACING.md, gap: SPACING.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  lines: { gap: SPACING.xxs },
});
