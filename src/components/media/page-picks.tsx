import { router } from 'expo-router';
import { ListChecks, ListPlus, Plus } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { rememberItems } from '@/api/item-memory';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { joinItemIds, MAX_PICKS } from '@/features/catalog/picks';
import { addButtonLabel } from '@/features/library/add-entries';
import { addToPlaylistLabel } from '@/features/playlists/add-items';
import type { PagePicks } from '@/hooks/use-page-picks';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import { PickedStrip } from './picked-strip';

/** Starts picking titles on the page, or ends it. Picks stay after Done, until Clear. */
export const SelectButton = ({ picks, label = 'Select' }: { picks: PagePicks; label?: string }): ReactElement => (
  <Button
    label={picks.selecting ? 'Done' : label}
    tone={picks.selecting ? 'negative' : 'light'}
    size="md"
    fullWidth={false}
    icon={picks.selecting ? undefined : <ListChecks size={18} color={COLORS.text.primary} />}
    accessibilityLabel={picks.selecting ? 'Done picking titles' : 'Pick several titles to add'}
    onPress={() => picks.setSelecting(!picks.selecting)}
  />
);

/** Over a list while picking: picks every title in it, or lets them all go. */
export const PickAllButton = ({ picks, items, noun = 'all' }: { picks: PagePicks; items: readonly MediaItem[]; noun?: string }): ReactElement | null => {
  if (!picks.selecting || items.length < 2) {
    return null;
  }

  const every = picks.allPicked(items);

  return (
    <Button
      label={every ? 'Unselect all' : `Select ${noun}`}
      tone="ghost"
      size="md"
      fullWidth={false}
      disabled={!every && picks.full}
      onPress={() => picks.toggleAll(items)}
    />
  );
};

const openAddToLibrary = (items: readonly MediaItem[]): void => {
  rememberItems([...items]);
  router.push({ pathname: '/sheets/add-entry', params: { itemId: joinItemIds(items.map((item) => item.id)) } });
};

const openAddToPlaylist = (items: readonly MediaItem[]): void => {
  rememberItems([...items]);
  router.push({ pathname: '/sheets/pick-playlists/[itemId]', params: { itemId: joinItemIds(items.map((item) => item.id)) } });
};

/**
 * Under a browse page while picking: the picked titles in a row that scrolls sideways, and the
 * buttons that take them all to the library or to playlists.
 */
export const PickBar = ({ picks }: { picks: PagePicks }): ReactElement | null => {
  if (!picks.selecting && picks.picked.length === 0) {
    return null;
  }

  const count = picks.picked.length;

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
            <View style={styles.flex}>
              <Button
                label={addButtonLabel(count)}
                tone="positive"
                size="md"
                icon={<Plus size={18} color={COLORS.text.inverse} />}
                onPress={() => openAddToLibrary(picks.picked)}
              />
            </View>
            <View style={styles.flex}>
              <Button
                label={addToPlaylistLabel(count)}
                tone="light"
                size="md"
                icon={<ListPlus size={18} color={COLORS.text.primary} />}
                onPress={() => openAddToPlaylist(picks.picked)}
              />
            </View>
          </View>
        </>
      )}
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  bar: { borderRadius: SIZES.radius.lg, padding: SPACING.md, gap: SPACING.sm },
  actions: { flexDirection: 'row', gap: SPACING.sm },
  flex: { flex: 1 },
});
