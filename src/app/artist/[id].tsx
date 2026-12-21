import { useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { countryName } from '@/api/links-api';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { BrowseList, TitleRow } from '@/components/media/browse-rows';
import { CreditAvatar } from '@/components/media/credit-avatar';
import { SectionTitle } from '@/components/shared/section-title';
import { AppText } from '@/components/ui/app-text';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { useArtistPage } from '@/hooks/api/use-browse';
import { COLORS, SPACING } from '@/theme';
import type { MediaItem } from '@/types';

const param = (value: string | string[] | undefined): string => (typeof value === 'string' ? value : '');

const ReleaseSection = ({ title, releases, artist }: { title: string; releases: MediaItem[]; artist: string }): ReactElement | null =>
  releases.length ? (
    <View style={styles.section}>
      <SectionTitle
        title={title}
        right={
          <AppText variant="caption" color={COLORS.text.muted}>
            {releases.length}
          </AppText>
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
          />
        ))}
      </BrowseList>
    </View>
  ) : null;

/**
 * An artist's page: their albums, EPs and singles, newest first. Each one opens its own page with
 * its tracklist, and every track there opens too.
 */
const ArtistScreen = (): ReactElement => {
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const page = useArtistPage(param(params.id), param(params.name) || undefined);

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

  const { artist, albums, eps, singles } = page.data;
  const facts = [artist.type, artist.country ? countryName(artist.country) : '', artist.since ? `Since ${artist.since}` : ''].filter(Boolean).join(' · ');

  return (
    <Screen mesh="bloom" header={<ScreenHeader back />}>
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

        {albums.length + eps.length + singles.length === 0 ? (
          <EmptyState illustration={<CassetteIllustration size={160} />} title="No releases listed yet" body="Check back later, or search for their songs." />
        ) : null}
        <ReleaseSection title="Albums" releases={albums} artist={artist.name} />
        <ReleaseSection title="EPs" releases={eps} artist={artist.name} />
        <ReleaseSection title="Singles" releases={singles} artist={artist.name} />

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
