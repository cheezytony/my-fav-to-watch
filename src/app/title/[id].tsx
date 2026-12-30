import { router, useLocalSearchParams } from 'expo-router';
import { Disc3 } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { coverStyle } from '@/api/cover-style';
import { countryName } from '@/api/links-api';
import { QUERY_KEYS } from '@/api/query-keys';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AddToLibraryButton } from '@/components/media/add-to-library-button';
import { AddToPlaylistButton } from '@/components/media/add-to-playlist-button';
import { BrowseList, CreditRow, TitleRow } from '@/components/media/browse-rows';
import { CreditedByline } from '@/components/media/credited-byline';
import { KIND_META } from '@/components/media/kind-meta';
import { ItemReviews } from '@/components/media/item-reviews';
import { MediaLinksSection } from '@/components/media/media-links';
import { PickAllButton, PickBar, SelectButton } from '@/components/media/page-picks';
import { Poster } from '@/components/media/poster';
import { Stagger } from '@/components/motion/stagger';
import { ScheduleButton } from '@/components/schedule/schedule-button';
import { CollapsibleList } from '@/components/shared/collapsible-list';
import { TitlePageSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { ErrorState } from '@/components/ui/state-views';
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
 * tracklist, with each track opening its own page (the tracklist and each group of people start as a
 * preview of five that can fold away or show all); the album a track is on; where to play it; and
 * the buttons to add it to the library in one tap (or open its library entry) and to playlists; and
 * reviews from the person and their friends, with asks for reviews either way.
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
    return <Screen header={<ScreenHeader back />}><TitlePageSkeleton label="Loading title" /></Screen>;
  }

  // Only with nothing to show: a refresh that fails keeps the page and says so in a notice.
  if (!details.data) {
    return (
      <Screen header={<ScreenHeader back />} refresh={[QUERY_KEYS.browse.title(id)]}>
        <ErrorState message={details.error?.message ?? 'We couldn’t open this title.'} onRetry={() => void details.refetch()} />
      </Screen>
    );
  }

  const { item, people, album, tracks } = details.data;
  const groups = groupCredits(people);
  const albumArtist = item.creator;
  // The title, where it plays, and whether it's already in the library.
  const refresh = [QUERY_KEYS.browse.title(id), QUERY_KEYS.mediaLinksOf(item.id), QUERY_KEYS.library.all, QUERY_KEYS.friends];

  return (
    <Screen mesh="sunrise" refresh={refresh} header={<ScreenHeader back />} footer={tracks.length ? <PickBar picks={picks} /> : undefined}>
      <Stagger style={styles.stack}>
        <View style={styles.head}>
          <Poster item={item} width={112} />
          <View style={styles.flex}>
            <AppText variant="heading" accessibilityRole="header">
              {item.title}
            </AppText>
            <CreditedByline item={item} people={people} />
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
          <AddToLibraryButton item={item} entry={entry} onOpenEntry={(opened) => router.push({ pathname: '/sheets/entry/[id]', params: { id: opened.id } })} />
          <AddToPlaylistButton item={item} />
          <ScheduleButton item={item} />
        </View>

        <ItemReviews item={item} />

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

        <CollapsibleList
          title="Tracklist"
          items={tracks}
          noun="tracks"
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
          renderRow={(track, index, first) => (
            <TitleRow
              key={track.id}
              first={first}
              hidePoster
              leading={String(index + 1)}
              item={track}
              subtitle={[track.creator !== albumArtist ? track.creator : '', track.detail].filter(Boolean).join(' · ') || undefined}
              pick={picks.selecting ? { picked: picks.isPicked(track.id), onToggle: () => picks.toggle(track), blocked: picks.full } : undefined}
            />
          )}
        />

        {groups.map((group) => (
          <CollapsibleList
            key={group.title}
            title={group.title}
            items={group.credits}
            noun="people"
            renderRow={(credit, _index, first) => <CreditRow key={`${credit.id}-${credit.role}`} credit={credit} first={first} />}
          />
        ))}

        <MediaLinksSection item={item} />
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  head: { flexDirection: 'row', gap: SPACING.lg, alignItems: 'center' },
  flex: { flex: 1, gap: 2 },
  actions: { gap: SPACING.sm },
  trackActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
});

export default TitleScreen;
