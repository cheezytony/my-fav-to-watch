import { useLocalSearchParams } from 'expo-router';
import { type ReactElement, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { countryName } from '@/api/links-api';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { BrowseList, TitleRow } from '@/components/media/browse-rows';
import { CreditAvatar } from '@/components/media/credit-avatar';
import { ListControls } from '@/components/media/list-controls';
import { PickAllButton, PickBar, SelectButton } from '@/components/media/page-picks';
import { SectionTitle } from '@/components/shared/section-title';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/search-field';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { ARTIST_SORTS, artistRows, isNarrowed, portfolioFacets, queryPortfolio, RELEASE_TYPES } from '@/features/browse/portfolio';
import { defaultQuery, type ListQuery } from '@/features/lists/list-query';
import { useArtistPage } from '@/hooks/api/use-browse';
import { type PagePicks, usePagePicks } from '@/hooks/use-page-picks';
import { COLORS, SPACING } from '@/theme';
import type { MediaItem } from '@/types';

const param = (value: string | string[] | undefined): string => (typeof value === 'string' ? value : '');

type ReleaseSectionProps = { title: string; releases: MediaItem[]; artist: string; picks: PagePicks };

const ReleaseSection = ({ title, releases, artist, picks }: ReleaseSectionProps): ReactElement | null =>
  releases.length ? (
    <View style={styles.section}>
      <SectionTitle
        title={title}
        right={
          picks.selecting && releases.length > 1 ? (
            <PickAllButton picks={picks} items={releases} noun={`all ${releases.length}`} />
          ) : (
            <AppText variant="caption" color={COLORS.text.muted}>
              {releases.length}
            </AppText>
          )
        }
      />
      <BrowseList>
        {releases.map((release, index) => (
          <TitleRow
            key={release.id}
            first={index === 0}
            item={release}
            subtitle={release.creator !== artist ? release.creator : undefined}
            meta={[String(release.year), release.detail].filter(Boolean).join(' · ')}
            pick={picks.selecting ? { picked: picks.isPicked(release.id), onToggle: () => picks.toggle(release), blocked: picks.full } : undefined}
          />
        ))}
      </BrowseList>
    </View>
  ) : null;

/**
 * An artist's page: their albums, EPs and singles, newest first. The releases can be searched by
 * title, sorted by year or name, and filtered by release type, decade and genre. Each one opens its
 * own page with its tracklist, and every track there opens too. Select picks several releases to add
 * to the library or playlists in one go.
 */
const ArtistScreen = (): ReactElement => {
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const page = useArtistPage(param(params.id), param(params.name) || undefined);
  const [query, setQuery] = useState<ListQuery>(() => defaultQuery('year'));
  const [search, setSearch] = useState('');
  const picks = usePagePicks();
  const rows = useMemo(() => (page.data ? artistRows(page.data) : []), [page.data]);
  const facets = useMemo(() => portfolioFacets(rows), [rows]);
  const shown = useMemo(() => queryPortfolio(rows, query, search), [rows, query, search]);
  const narrowed = isNarrowed(query, search);
  const ofType = (type: (typeof RELEASE_TYPES)[number]): MediaItem[] => shown.filter((row) => row.tags?.includes(type)).map((row) => row.item);

  if (page.isLoading) {
    return <Screen header={<ScreenHeader back />}>{<LoadingState label="Loading discography" />}</Screen>;
  }

  if (page.isError || !page.data) {
    return (
      <Screen header={<ScreenHeader back />}>
        <ErrorState message={page.error?.message ?? 'We couldn’t open this artist.'} onRetry={() => void page.refetch()} />
      </Screen>
    );
  }

  const { artist } = page.data;
  const facts = [artist.type, artist.country ? countryName(artist.country) : '', artist.since ? `Since ${artist.since}` : ''].filter(Boolean).join(' · ');

  return (
    <Screen
      mesh="bloom"
      header={<ScreenHeader back right={rows.length > 0 ? <SelectButton picks={picks} /> : undefined} />}
      footer={<PickBar picks={picks} />}
    >
      <View style={styles.stack}>
        <View style={styles.head}>
          <CreditAvatar id={artist.id} name={artist.name} size={88} imageUrl={artist.imageUrl} />
          <View style={styles.flex}>
            <AppText variant="title" accessibilityRole="header">
              {artist.name}
            </AppText>
            {facts ? (
              <AppText variant="caption" color={COLORS.text.secondary}>
                {facts}
              </AppText>
            ) : null}
            {artist.genres.length ? (
              <AppText variant="caption" color={COLORS.text.muted}>
                {artist.genres.join(', ')}
              </AppText>
            ) : null}
          </View>
        </View>

        {rows.length > 1 || narrowed ? (
          <>
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Search albums, EPs and singles"
              accessibilityLabel={`Search ${artist.name}’s releases`}
            />
            <ListControls
              query={query}
              onQuery={setQuery}
              sorts={ARTIST_SORTS}
              rows={['tag', 'year', 'genre']}
              facets={facets}
              tagName="Release type"
              subject="releases"
            />
          </>
        ) : null}

        {narrowed && shown.length > 0 ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            {`${shown.length} of ${rows.length} match`}
          </AppText>
        ) : null}

        {rows.length === 0 ? (
          <EmptyState illustration={<CassetteIllustration size={160} />} title="No releases listed yet" body="Check back later, or search for their songs." />
        ) : null}
        {rows.length > 0 && shown.length === 0 ? (
          <EmptyState
            illustration={<CassetteIllustration size={160} />}
            title="Nothing matches"
            body="No release here fits your search and every filter you picked."
            action={
              <Button
                label="Clear search and filters"
                tone="light"
                fullWidth={false}
                onPress={() => {
                  setSearch('');
                  setQuery({ ...query, filters: {} });
                }}
              />
            }
          />
        ) : null}
        {RELEASE_TYPES.map((type) => (
          <ReleaseSection key={type} title={type} releases={ofType(type)} artist={artist.name} picks={picks} />
        ))}

        <AppText variant="caption" color={COLORS.text.muted}>
          {[artist.id.startsWith('itr_') ? 'Music data from Apple iTunes.' : 'Music data from MusicBrainz and the Cover Art Archive.', artist.imageUrl ? 'Photo from Deezer.' : ''].filter(Boolean).join(' ')}
        </AppText>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
  head: { flexDirection: 'row', gap: SPACING.lg, alignItems: 'center' },
  flex: { flex: 1, gap: SPACING.xs },
  section: { gap: SPACING.sm },
});

export default ArtistScreen;
