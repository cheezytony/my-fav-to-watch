import { router, useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { rememberItems } from '@/api/item-memory';
import { SheetContainer } from '@/components/layout/sheet-container';
import { AddToPlaylistButton } from '@/components/media/add-to-playlist-button';
import { statusLabel } from '@/components/media/kind-meta';
import { MediaLinksSection } from '@/components/media/media-links';
import { TitleHead } from '@/components/media/title-head';
import { TitlePeopleLinks } from '@/components/media/title-people-links';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/state-views';
import { useKnownItem } from '@/hooks/use-known-item';
import { useLibraryEntryForItem } from '@/hooks/use-open-title';
import { COLORS, PALETTE, SPACING } from '@/theme';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

/**
 * A title that isn't in the person's library yet, opened from a profile or a playlist: where to play it,
 * and the two ways to keep it, in the library or in one or more playlists. If it is in the library by now,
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
          <>
            <AppText variant="body" color={COLORS.text.secondary}>
              {`In your library · ${statusLabel(entry.status, item.kind)}`}
            </AppText>
            <Button label="Open in your library" tone="positive" size="md" onPress={() => router.replace({ pathname: '/sheets/entry/[id]', params: { id: entry.id } })} />
          </>
        ) : (
          <Button
            label="Add to library"
            tone="positive"
            size="md"
            icon={<Plus size={18} color={PALETTE.white} />}
            onPress={() => {
              rememberItems([item]);
              router.push({ pathname: '/sheets/add-entry', params: { itemId: item.id } });
            }}
          />
        )}
        <AddToPlaylistButton item={item} />
      </Transition.ScrollView>
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
});

export default withSignedInUser(TitleSheet);
