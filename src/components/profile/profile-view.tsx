import { router } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { type ReactElement, type ReactNode, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { useContentFrame } from '@/components/layout/content-frame';
import { Avatar } from '@/components/media/avatar';
import { itemByline } from '@/components/media/kind-meta';
import { KindStats } from '@/components/media/kind-stats';
import { PlaylistCard } from '@/components/media/playlist-card';
import { Poster } from '@/components/media/poster';
import { RatingStars } from '@/components/media/rating-stars';
import { Stagger } from '@/components/motion/stagger';
import { AppText } from '@/components/ui/app-text';
import { GlassSurface } from '@/components/ui/glass-surface';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Segmented } from '@/components/ui/segmented';
import { EmptyState } from '@/components/ui/state-views';
import { useOpenTitle } from '@/hooks/use-open-title';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { PublicProfile } from '@/types';

type ProfileViewProps = {
  profile: PublicProfile;
  actions?: ReactNode;
};

type Shelf = 'library' | 'reviews' | 'playlists';

/** What anyone sees at /u/handle. The person's own profile tab uses it too, so they see what others see. */
export const ProfileView = ({ profile, actions }: ProfileViewProps): ReactElement => {
  const { width } = useWindowDimensions();
  const frame = useContentFrame();
  const [shelf, setShelf] = useState<Shelf>('library');
  const openTitle = useOpenTitle();
  const { user, stats, library, playlists, isPrivate } = profile;
  // Profiles saved on the device before reviews existed have none.
  const reviews = profile.reviews ?? [];
  // The profile card's own padding comes off the screen's content width; big screens fit more covers to a row.
  const contentWidth = frame.layout.wide ? frame.width - SPACING.lg * 2 : Math.min(width, SIZES.maxContentWidth) - SPACING.lg * 2;
  const columns = frame.layout.wide ? Math.max(4, Math.floor(contentWidth / 150)) : contentWidth > 520 ? 4 : 3;
  const posterWidth = Math.floor((contentWidth - SPACING.md * (columns - 1)) / columns);
  // Big screens set the cover's text from the left; phones keep it centred under the avatar.
  const align = frame.layout.wide ? 'left' : 'center';

  return (
    <Stagger style={styles.stack}>
      <GlassSurface strong style={[styles.hero, frame.layout.wide && styles.start]}>
        <Avatar user={user} size={84} ring />
        <View style={[styles.names, frame.layout.wide && styles.start]}>
          <AppText variant="title" align={align}>
            {user.name}
          </AppText>
          <AppText variant="bodyStrong" color={COLORS.text.accent} align={align}>
            {`@${user.handle}`}
          </AppText>
          {user.bio ? (
            <AppText variant="body" color={COLORS.text.secondary} align={align}>
              {user.bio}
            </AppText>
          ) : null}
        </View>
        {user.favoriteGenres.length > 0 ? (
          <View style={[styles.genres, frame.layout.wide && styles.genresStart]}>
            {user.favoriteGenres.map((genre) => (
              <View key={genre} style={styles.genre}>
                <AppText variant="caption">{genre}</AppText>
              </View>
            ))}
          </View>
        ) : null}
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </GlassSurface>

      {isPrivate ? (
        <EmptyState
          illustration={<Lock size={56} color={COLORS.text.muted} />}
          title="This profile is private"
          body={`${user.name.split(' ')[0]} keeps their library to themselves for now.`}
        />
      ) : (
        <View style={styles.stack}>
          <KindStats stats={stats} />
          <Segmented<Shelf>
            accessibilityLabel="Profile section"
            value={shelf}
            onChange={setShelf}
            options={[
              { value: 'library', label: `Library (${library.length})` },
              { value: 'reviews', label: `Reviews (${reviews.length})` },
              { value: 'playlists', label: `Playlists (${playlists.length})` },
            ]}
          />
          {shelf === 'library' && library.length === 0 ? (
            <EmptyState illustration={<EmptyShelfIllustration size={180} />} title="Nothing public yet" body="Public titles from the library show up here." />
          ) : null}
          {shelf === 'library' ? (
            <View style={styles.grid}>
              {library.map((entry) => (
                <PressableScale
                  pressScale={MOTION.press.scale.card}
                  key={entry.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${entry.item.title}, ${entry.rating} stars`}
                  style={{ width: posterWidth }}
                  onPress={() => openTitle(entry.item)}
                >
                  <Poster item={entry.item} width={posterWidth} />
                  <AppText variant="caption" numberOfLines={1} style={styles.caption}>
                    {entry.item.title}
                  </AppText>
                  <RatingStars value={entry.rating} size={11} />
                </PressableScale>
              ))}
            </View>
          ) : null}
          {shelf === 'reviews' && reviews.length === 0 ? (
            <EmptyState illustration={<EmptyShelfIllustration size={180} />} title="No reviews yet" body="Titles rated or given a note show up here." />
          ) : null}
          {shelf === 'reviews' && reviews.length > 0 ? (
            <GlassSurface style={styles.reviews}>
              {reviews.map((entry, index) => (
                <PressableScale
                  pressScale={MOTION.press.scale.card}
                  key={entry.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${entry.item.title}, ${entry.rating} stars${entry.note ? `, ${entry.note}` : ''}`}
                  style={({ pressed }) => [styles.review, index > 0 && styles.divider, pressed && styles.pressed]}
                  onPress={() => openTitle(entry.item)}
                >
                  <Poster item={entry.item} width={48} />
                  <View style={styles.reviewBody}>
                    <AppText variant="bodyStrong" numberOfLines={1}>
                      {entry.item.title}
                    </AppText>
                    <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
                      {itemByline(entry.item)}
                    </AppText>
                    {entry.rating > 0 ? <RatingStars value={entry.rating} size={12} /> : null}
                    {entry.note ? (
                      <AppText variant="body" numberOfLines={3}>
                        {entry.note}
                      </AppText>
                    ) : null}
                  </View>
                </PressableScale>
              ))}
            </GlassSurface>
          ) : null}
          {shelf === 'playlists' && playlists.length === 0 ? (
            <EmptyState illustration={<EmptyShelfIllustration size={180} />} title="No public playlists" body="Public playlists this person owns show up here." />
          ) : null}
          {shelf === 'playlists'
            ? playlists.map((playlist) => (
                <PlaylistCard key={playlist.id} playlist={playlist} onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: playlist.id } })} />
              ))
            : null}
        </View>
      )}
    </Stagger>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.lg },
  hero: { alignItems: 'center', gap: SPACING.md, padding: SPACING.xl, borderRadius: SIZES.radius.xl },
  names: { gap: SPACING.xxs, alignItems: 'center' },
  genres: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACING.xs },
  genresStart: { justifyContent: 'flex-start' },
  start: { alignItems: 'flex-start' },
  genre: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: SIZES.radius.pill, backgroundColor: COLORS.bg.chip },
  actions: { flexDirection: 'row', gap: SPACING.sm, alignSelf: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  caption: { marginTop: SPACING.xs },
  reviews: { borderRadius: SIZES.radius.lg, paddingHorizontal: SPACING.md },
  review: { flexDirection: 'row', gap: SPACING.md, paddingVertical: SPACING.md },
  reviewBody: { flex: 1, gap: SPACING.xxs },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border.subtle },
  pressed: { opacity: 0.7 },
});
