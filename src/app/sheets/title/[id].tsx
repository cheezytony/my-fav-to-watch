import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { SheetContainer } from '@/components/layout/sheet-container';
import { AddToLibraryButton } from '@/components/media/add-to-library-button';
import { ScheduleButton } from '@/components/schedule/schedule-button';
import { AddToPlaylistButton } from '@/components/media/add-to-playlist-button';
import { statusLabel } from '@/components/media/kind-meta';
import { ItemReviews } from '@/components/media/item-reviews';
import { MediaLinksSection } from '@/components/media/media-links';
import { TitleHead } from '@/components/media/title-head';
import { TitlePeopleLinks } from '@/components/media/title-people-links';
import { AppText } from '@/components/ui/app-text';
import { ErrorState } from '@/components/ui/state-views';
import { useKnownItem } from '@/hooks/use-known-item';
import { useLibraryEntryForItem } from '@/hooks/use-open-title';
import { COLORS, SPACING } from '@/theme';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

/**
 * A title that isn't in the person's library yet, opened from a profile or a playlist: where to play it,
 * and the two ways to keep it: straight into the library in one tap, or into one or more playlists. If it is in the library by now,
 * the library's own sheet is one tap away.
 */
const TitleSheet = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const item = useKnownItem(id);
  const entry = useLibraryEntryForItem(id);

  if (!item) {
    return (
      <SheetContainer snapPoints={SHEET_SNAPS.title} title="Couldn’t open this">
        <ErrorState message="Open the title again from a profile, a playlist or search." />
      </SheetContainer>
    );
  }

  return (
    <SheetContainer snapPoints={SHEET_SNAPS.title}>
      <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <TitleHead item={item} />
        <TitlePeopleLinks item={item} />
        <MediaLinksSection item={item} />
        {entry ? (
          <AppText variant="body" color={COLORS.text.secondary}>
            {`In your library · ${statusLabel(entry.status, item.kind)}`}
          </AppText>
        ) : null}
        <AddToLibraryButton item={item} entry={entry} onOpenEntry={(opened) => router.replace({ pathname: '/sheets/entry/[id]', params: { id: opened.id } })} />
        <AddToPlaylistButton item={item} />
        <ScheduleButton item={item} />
        <ItemReviews item={item} />
      </Transition.ScrollView>
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
});

export default withSignedInUser(TitleSheet);
