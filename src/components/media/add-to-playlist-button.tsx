import { router } from 'expo-router';
import { ListPlus } from 'lucide-react-native';
import { type ReactElement, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { rememberItems } from '@/api/item-memory';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { usePlaylists } from '@/hooks/api/use-playlists';
import { COLORS, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import { playlistsHolding } from '@/features/playlists/add-to-playlists';

/** Opens the playlist picker for a title, and says how many of the person's playlists already hold it. */
export const AddToPlaylistButton = ({ item }: { item: MediaItem }): ReactElement => {
  const playlists = usePlaylists();
  const holding = useMemo(() => playlistsHolding(playlists.data?.data ?? [], item.id).size, [playlists.data, item.id]);

  return (
    <View style={styles.stack}>
      <Button
        label="Add to playlist"
        tone="positive"
        size="md"
        icon={<ListPlus size={18} color={COLORS.text.onColor} />}
        onPress={() => {
          rememberItems([item]);
          router.push({ pathname: '/sheets/pick-playlists/[itemId]', params: { itemId: item.id } });
        }}
      />
      {holding > 0 ? (
        <AppText variant="caption" color={COLORS.text.muted} align="center">
          {`In ${holding} of your playlists`}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.xxs },
});
