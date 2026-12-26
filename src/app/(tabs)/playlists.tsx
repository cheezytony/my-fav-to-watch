import { router } from 'expo-router';
import { Plus, Ticket } from 'lucide-react-native';
import { type ReactElement, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { PlaylistCard } from '@/components/media/playlist-card';
import { Stagger } from '@/components/motion/stagger';
import { TabListSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { SearchField } from '@/components/ui/search-field';
import { EmptyState, ErrorState } from '@/components/ui/state-views';
import { playlistMatches } from '@/features/lists/selection';
import { usePlaylists } from '@/hooks/api/use-playlists';
import { COLORS, SPACING } from '@/theme';

const PlaylistsTab = (): ReactElement => {
  const playlists = usePlaylists();
  const [search, setSearch] = useState('');
  const rows = useMemo(() => playlists.data?.data ?? [], [playlists.data]);
  const shown = useMemo(() => rows.filter((playlist) => playlistMatches(playlist, search)), [rows, search]);
  const searching = search.trim().length > 0;

  return (
    <Screen
      mesh="sunrise"
      base="petal"
      withTabBar
      refreshControl={<RefreshControl refreshing={playlists.isRefetching} onRefresh={() => void playlists.refetch()} tintColor={COLORS.action.active} />}
      header={
        <ScreenHeader
          large
          title="Playlists"
          subtitle="Shared lists you make with friends."
          right={
            <>
              <IconButton label="Join with a code" icon={<Ticket size={20} color={COLORS.text.primary} />} onPress={() => router.push('/sheets/join')} />
              <IconButton label="New playlist" tone="dark" icon={<Plus size={22} color={COLORS.text.inverse} />} onPress={() => router.push('/sheets/create-playlist')} />
            </>
          }
        />
      }
    >
      <Stagger style={styles.stack}>
        {playlists.isLoading ? <TabListSkeleton label="Loading playlists" row="cover" count={4} /> : null}
        {playlists.isError ? <ErrorState message={playlists.error.message} onRetry={() => void playlists.refetch()} /> : null}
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
        {shown.map((playlist) => (
          <PlaylistCard key={playlist.id} playlist={playlist} onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: playlist.id } })} />
        ))}
      </Stagger>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
});

export default PlaylistsTab;
