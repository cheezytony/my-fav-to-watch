import { router, useLocalSearchParams } from 'expo-router';
import { ListPlus } from 'lucide-react-native';
import { type ReactElement, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { PlaylistTapList } from '@/components/media/playlist-tap-list';
import { ListCardSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { useCurrentUser } from '@/context/auth-context';
import { usePlaylists } from '@/hooks/api/use-playlists';
import { useKnownItems } from '@/hooks/use-known-items';
import { usePlaylistTaps } from '@/hooks/use-playlist-taps';
import { COLORS, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import { joinItemIds, splitItemIds, titlesLabel } from '@/features/catalog/picks';
import { canEditAs } from '@/features/members/editors';
import { playlistsHolding, playlistTapMessage } from '@/features/playlists/add-to-playlists';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

const openNewPlaylist = (items: MediaItem[]): void => {
  router.push({ pathname: '/sheets/create-playlist', params: { itemId: joinItemIds(items.map((item) => item.id)) } });
};

/**
 * Puts one title, or several picked on a page (their ids joined with commas in `itemId`), into the
 * person's playlists. A tap on a playlist adds them to it straight away, and a second tap takes
 * them back out. Playlists that already hold every one show ticked and can't be tapped; a new
 * playlist made from here gets the titles straight away.
 */
const PickPlaylistsSheet = (): ReactElement => {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const ids = useMemo(() => splitItemIds(itemId), [itemId]);
  const items = useKnownItems(ids);
  const playlists = usePlaylists();
  const user = useCurrentUser();
  const taps = usePlaylistTaps(items);
  // Only playlists the person can edit take new titles.
  const list = useMemo(() => (playlists.data?.data ?? []).filter((playlist) => canEditAs(playlist, user.id)), [playlists.data, user.id]);
  const held = useMemo(() => playlistsHolding(list, items.map((item) => item.id)), [list, items]);
  const several = items.length > 1;
  const subject = titlesLabel(items);
  const message = taps.note ? playlistTapMessage(taps.note) : undefined;

  if (items.length === 0) {
    return (
      <SheetContainer title="Couldn’t open this">
        <ErrorState message="Open the title again from your library, a playlist or search." />
      </SheetContainer>
    );
  }

  const newPlaylistButton = (
    <Button label="New playlist" tone="positive" size="md" icon={<ListPlus size={18} color={COLORS.text.onColor} />} onPress={() => openNewPlaylist(items)} />
  );

  return (
    <SheetContainer snapPoints={SHEET_SNAPS.pickPlaylists} title="Add to playlists" subtitle={subject}>
      <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {playlists.isLoading ? (
          <SkeletonGroup label="Loading your playlists">
            <ListCardSkeleton count={4} leading="none" />
          </SkeletonGroup>
        ) : null}
        {playlists.isError ? <ErrorState message={playlists.error.message} onRetry={() => void playlists.refetch()} /> : null}
        {playlists.isSuccess && list.length === 0 ? (
          <EmptyState
            illustration={<CassetteIllustration size={130} />}
            title="No playlists yet"
            body={several ? `Make one and all ${items.length} titles go straight in.` : `Make one and ${subject} goes straight in.`}
            action={newPlaylistButton}
          />
        ) : null}
        {list.length > 0 ? (
          <>
            <View style={styles.field}>
              <AppText variant="label">Your playlists</AppText>
              <AppText variant="caption" color={COLORS.text.secondary}>
                {several ? 'Tap a playlist to add all of these titles to it.' : 'Tap a playlist to add this title to it.'}
              </AppText>
              <PlaylistTapList playlists={list} heldIds={held} states={taps.states} onTap={taps.tap} />
            </View>
            {message ? (
              <AppText
                variant="caption"
                color={message.error ? COLORS.action.danger : COLORS.text.secondary}
                align="center"
                accessibilityLiveRegion="polite"
              >
                {message.error ?? message.success}
              </AppText>
            ) : null}
            {newPlaylistButton}
            <Button label="Done" tone="negative" size="md" onPress={() => router.back()} />
          </>
        ) : null}
      </Transition.ScrollView>
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
  field: { gap: SPACING.xs },
});

export default withSignedInUser(PickPlaylistsSheet);
