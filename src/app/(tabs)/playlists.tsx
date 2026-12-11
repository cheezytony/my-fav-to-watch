import { router } from 'expo-router';
import { Plus, Ticket } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { CassetteIllustration } from '@/components/illustrations/illustrations';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { PlaylistCard } from '@/components/media/playlist-card';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { usePlaylists } from '@/hooks/api/use-playlists';
import { COLORS, SPACING } from '@/theme';

const PlaylistsTab = (): ReactElement => {
  const playlists = usePlaylists();
  const rows = playlists.data?.data ?? [];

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
      <View style={styles.stack}>
        {playlists.isLoading ? <LoadingState label="Loading playlists" /> : null}
        {playlists.isError ? <ErrorState message={playlists.error.message} onRetry={() => void playlists.refetch()} /> : null}
        {playlists.isSuccess && rows.length === 0 ? (
          <EmptyState
            illustration={<CassetteIllustration size={200} />}
            title="No playlists yet"
            body="Start one and invite friends, or join a friend’s with their code."
            action={<Button label="Start a playlist" tone="positive" fullWidth={false} onPress={() => router.push('/sheets/create-playlist')} />}
          />
        ) : null}
        {rows.map((playlist) => (
          <PlaylistCard key={playlist.id} playlist={playlist} onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: playlist.id } })} />
        ))}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.md },
});

export default PlaylistsTab;
