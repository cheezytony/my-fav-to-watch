import { router } from 'expo-router';
import { Plus, Ticket } from 'lucide-react-native';
import { type ReactElement, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { QUERY_KEYS } from '@/api/query-keys';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { CardGrid } from '@/components/layout/card-grid';
import { PlaylistCard } from '@/components/media/playlist-card';
import { Stagger } from '@/components/motion/stagger';
import { TabListSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/search-field';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { playlistMatches } from '@/features/lists/selection';
import { usePlaylists } from '@/hooks/api/use-playlists';
import { useScreenLayout } from '@/hooks/use-screen-layout';
import { COLORS, SPACING } from '@/theme';

const REFRESH_KEYS = [QUERY_KEYS.playlists.all];

const PlaylistsTab = (): ReactElement => {
  const playlists = usePlaylists();
  const { wide } = useScreenLayout();
  const [search, setSearch] = useState('');
  const rows = useMemo(() => playlists.data?.data ?? [], [playlists.data]);
  const shown = useMemo(() => rows.filter((playlist) => playlistMatches(playlist, search)), [rows, search]);
  const searching = search.trim().length > 0;

  const cards = shown.map((playlist) => (
    <PlaylistCard key={playlist.id} playlist={playlist} onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: playlist.id } })} />
  ));

  return (
    <Screen
      mesh="sunrise"
      base="petal"
      withTabBar
      refresh={REFRESH_KEYS}
      header={
        <ScreenHeader
          large
          title="Playlists"
          subtitle="Shared lists you make with friends."
          right={
            <>
              <Button label="Join with a code" tone="light" size="md" fullWidth={false} icon={<Ticket size={16} color={COLORS.text.primary} />} onPress={() => router.push('/sheets/join')} />
              <Button label="New playlist" tone="active" size="md" fullWidth={false} icon={<Plus size={16} color={COLORS.text.inverse} />} onPress={() => router.push('/sheets/create-playlist')} />
            </>
          }
        />
      }
    >
      <Stagger style={styles.stack}>
        {playlists.isLoading ? <TabListSkeleton label="Loading playlists" row="cover" count={4} /> : null}
        {playlists.isError && !playlists.data ? <ErrorState message={playlists.error.message} onRetry={() => void playlists.refetch()} /> : null}
        {playlists.isSuccess && rows.length === 0 ? (
          <EmptyState
            illustration={<CassetteIllustration size={200} />}
            title="No playlists yet"
            body="Start one and invite friends, or join a friend’s with their code."
            action={<Button label="Start a playlist" tone="positive" fullWidth={false} onPress={() => router.push('/sheets/create-playlist')} />}
          />
        ) : null}
        {rows.length > 1 || searching ? (
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search playlists and their titles"
            accessibilityLabel="Search your playlists by name, owner or a title in them"
          />
        ) : null}
        {playlists.isSuccess && rows.length > 0 && searching ? (
          <AppText variant="caption" color={COLORS.text.secondary}>
            {shown.length === 0 ? `No playlist matches “${search.trim()}”.` : `${shown.length} of ${rows.length} ${rows.length === 1 ? 'playlist' : 'playlists'} match`}
          </AppText>
        ) : null}
        {wide ? <CardGrid>{cards}</CardGrid> : cards}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
});

export default PlaylistsTab;
