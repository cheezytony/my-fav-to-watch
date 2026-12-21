import { router, useLocalSearchParams } from 'expo-router';
import { Disc3, Plus } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { coverStyle } from '@/api/cover-style';
import { countryName } from '@/api/links-api';
import { rememberItems } from '@/api/item-memory';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AddToPlaylistButton } from '@/components/media/add-to-playlist-button';
import { BrowseList, CreditRow, TitleRow } from '@/components/media/browse-rows';
import { itemByline, KIND_META } from '@/components/media/kind-meta';
import { MediaLinksSection } from '@/components/media/media-links';
import { PickAllButton, PickBar, SelectButton } from '@/components/media/page-picks';
import { Poster } from '@/components/media/poster';
import { SectionTitle } from '@/components/shared/section-title';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/state-views';
import { groupCredits } from '@/features/browse/credits';
import { useTitleDetails } from '@/hooks/api/use-browse';
import { useLibraryEntryForItem } from '@/hooks/use-open-title';
import { usePagePicks } from '@/hooks/use-page-picks';
import { COLORS, SPACING } from '@/theme';
import type { MediaItem } from '@/types';

const param = (value: string | string[] | undefined): string | undefined => (typeof value === 'string' && value ? value : undefined);

/** "Movie · 2010 · 2h 28m · United States". */
const metaLine = (item: MediaItem): string =>
  [KIND_META[item.kind].label, String(item.year), item.detail, item.country ? countryName(item.country) : ''].filter(Boolean).join(' · ');

/**
 * A title's own page: who made it, with each person opening what else they made; an album's
 * tracklist, with each track opening its own page; the album a track is on; where to play it; and
 * the buttons to add it to the library (or open its library entry) and to playlists.
 */
const TitleScreen = (): ReactElement => {
  const params = useLocalSearchParams<{ id: string; title?: string; creator?: string }>();
  const id = param(params.id) ?? '';
  const details = useTitleDetails(id ? { id, title: param(params.title), creator: param(params.creator) } : undefined);
  // The page's id can differ from the item's when MusicBrainz was down and iTunes answered.
  const entry = useLibraryEntryForItem(details.data?.item.id ?? id);
  // Tracks picked from an album's tracklist, to add several at once.
  const picks = usePagePicks();

  if (details.isLoading) {
    return <Screen header={<ScreenHeader back />}>{<LoadingState label="Loading title" />}</Screen>;
  }

  if (details.isError || !details.data) {
    return (
      <Screen header={<ScreenHeader back />}>
        <ErrorState message={details.error?.message ?? 'We couldn’t open this title.'} onRetry={() => void details.refetch()} />
      </Screen>
    );
  }

  const { item, people, album, tracks } = details.data;
  const groups = groupCredits(people);
  const albumArtist = item.creator;

  const onAddToLibrary = (): void => {
    rememberItems([item]);
    router.push({ pathname: '/sheets/add-entry', params: { itemId: item.id } });
  };

  return (
    <Screen mesh="sunrise" header={<ScreenHeader back />} footer={tracks.length ? <PickBar picks={picks} /> : undefined}>
      <View style={styles.stack}>
        <View style={styles.head}>
          <Poster item={item} width={112} />
          <View style={styles.flex}>
            <AppText variant="heading" accessibilityRole="header">
              {item.title}
            </AppText>
            {itemByline(item) ? (
              <AppText variant="body" color={COLORS.text.secondary}>
                {itemByline(item)}
              </AppText>
            ) : null}
            <AppText variant="caption" color={COLORS.text.muted}>
              {metaLine(item)}
            </AppText>
            {item.genres.length ? (
              <AppText variant="caption" color={COLORS.text.muted}>
                {item.genres.join(', ')}
              </AppText>
            ) : null}
          </View>
        </View>

        <View style={styles.actions}>
          {entry ? (
            <Button label="Open in your library" tone="positive" size="md" onPress={() => router.push({ pathname: '/sheets/entry/[id]', params: { id: entry.id } })} />
          ) : (
            <Button label="Add to library" tone="positive" size="md" icon={<Plus size={18} color={COLORS.text.inverse} />} onPress={onAddToLibrary} />
          )}
          <AddToPlaylistButton item={item} />
        </View>

        {album ? (
          <BrowseList>
            <TitleRow
              first
              item={{ ...item, ...coverStyle(album.id), id: album.id, kind: 'album', title: album.title, detail: '' }}
              subtitle="From the album"
              meta={albumArtist}
            />
          </BrowseList>
        ) : null}

        {tracks.length ? (
          <>
            <SectionTitle
              title="Tracklist"
              right={
                tracks.length > 1 ? (
                  <View style={styles.trackActions}>
                    <PickAllButton picks={picks} items={tracks} noun="all tracks" />
                    <SelectButton picks={picks} label="Select tracks" />
                  </View>
                ) : (
                  <Disc3 size={18} color={COLORS.text.muted} />
                )
              }
            />
            <BrowseList>
              {tracks.map((track, index) => (
                <TitleRow
                  key={track.id}
                  first={index === 0}
                  hidePoster
                  leading={String(index + 1)}
                  item={track}
                  subtitle={[track.creator !== albumArtist ? track.creator : '', track.detail].filter(Boolean).join(' · ') || undefined}
                  pick={picks.selecting ? { picked: picks.isPicked(track.id), onToggle: () => picks.toggle(track), blocked: picks.full } : undefined}
                />
              ))}
            </BrowseList>
          </>
        ) : null}

        {groups.map((group) => (
          <View key={group.title} style={styles.group}>
            <SectionTitle title={group.title} />
            <BrowseList>
              {group.credits.map((credit, index) => (
                <CreditRow key={`${credit.id}-${credit.role}`} credit={credit} first={index === 0} />
              ))}
            </BrowseList>
          </View>
        ))}

        <MediaLinksSection item={item} />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  head: { flexDirection: 'row', gap: SPACING.lg, alignItems: 'center' },
  flex: { flex: 1, gap: 2 },
  actions: { gap: SPACING.sm },
  group: { gap: SPACING.sm },
  trackActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
});

export default TitleScreen;
