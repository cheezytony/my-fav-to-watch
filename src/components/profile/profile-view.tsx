import { router } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { type ReactElement, type ReactNode, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { CardGrid } from '@/components/layout/card-grid';
import { useContentFrame } from '@/components/layout/content-frame';
import { Avatar } from '@/components/media/avatar';
import { CATEGORIES, CATEGORY_META, itemByline } from '@/components/media/kind-meta';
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
import type { ScreenSize } from '@/hooks/use-screen-layout';
import { COLORS, MOTION, SIZES, SPACING } from '@/theme';
import type { KindCounts, Playlist, PublicProfile } from '@/types';

type ProfileViewProps = {
  profile: PublicProfile;
  actions?: ReactNode;
};

type Shelf = 'library' | 'reviews' | 'playlists';

/** How wide the profile card's column is on bigger screens, from the design boards. */
const PROFILE_CARD_WIDTH: Record<ScreenSize, number> = { phone: 0, tablet: 320, laptop: 340, large: 380 };

/** The space between the profile card and the shelves beside it. */
const COLUMN_GAP = SPACING.xxxl;

/** About how wide a cover is in the shelf on bigger screens; the row fits as many as it can. */
const COVER_TARGET = 130;

/** The counts inside the profile card on bigger screens, where the card has a column to itself. */
const CardStats = ({ stats }: { stats: KindCounts | undefined }): ReactElement => (
  <View style={styles.cardStats} accessibilityLabel="Library counts">
    {CATEGORIES.map((kind) => (
      <View key={kind} style={styles.cardStat}>
        <AppText variant="heading">{stats ? String(stats[kind] ?? 0) : '–'}</AppText>
        <AppText variant="caption" color={COLORS.text.secondary} numberOfLines={1}>
          {CATEGORY_META[kind].plural}
        </AppText>
      </View>
    ))}
  </View>
);

const openPlaylist = (id: string): void => router.push({ pathname: '/playlist/[id]', params: { id } });

/** Public playlists: a list on a phone, a grid beside the profile card on bigger screens. */
const PlaylistShelf = ({ playlists, wide, width, columns }: { playlists: Playlist[]; wide: boolean; width: number; columns: number }): ReactElement => {
  const cards = playlists.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onPress={() => openPlaylist(playlist.id)} />);

  return wide ? (
    <CardGrid width={width} columns={columns}>
      {cards}
    </CardGrid>
  ) : (
    <>{cards}</>
  );
};

/** What anyone sees at /u/handle. The person's own profile tab uses it too, so they see what others see. */
export const ProfileView = ({ profile, actions }: ProfileViewProps): ReactElement => {
  const { width } = useWindowDimensions();
  const frame = useContentFrame();
  const [shelf, setShelf] = useState<Shelf>('library');
  const openTitle = useOpenTitle();
  const { user, stats, library, playlists, isPrivate } = profile;
  // Profiles saved on the device before reviews existed have none.
  const reviews = profile.reviews ?? [];
  const wide = frame.layout.wide;
  // Big screens put the profile card in a column of its own, with the shelves beside it.
  const cardWidth = PROFILE_CARD_WIDTH[frame.layout.size];
  const contentWidth = wide ? frame.width - cardWidth - COLUMN_GAP : Math.min(width, SIZES.maxContentWidth) - SPACING.lg * 2;
  const columns = wide ? Math.max(3, Math.floor((contentWidth + SPACING.md) / (COVER_TARGET + SPACING.md))) : contentWidth > 520 ? 4 : 3;
  const posterWidth = Math.floor((contentWidth - SPACING.md * (columns - 1)) / columns);
  const align = 'center';

  const hero = (
    <GlassSurface strong style={styles.hero}>
      <Avatar user={user} size={84} ring />
      <View style={styles.names}>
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
        <View style={styles.genres}>
          {user.favoriteGenres.map((genre) => (
            <View key={genre} style={styles.genre}>
              <AppText variant="caption">{genre}</AppText>
            </View>
          ))}
        </View>
      ) : null}
      {wide && !isPrivate ? <CardStats stats={stats} /> : null}
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </GlassSurface>
  );

  const shelves = isPrivate ? (
    <EmptyState
      illustration={<Lock size={56} color={COLORS.text.muted} />}
      title="This profile is private"
      body={`${user.name.split(' ')[0]} keeps their library to themselves for now.`}
    />
  ) : (
    <View style={styles.stack}>
      {wide ? null : <KindStats stats={stats} />}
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
      {shelf === 'playlists' && playlists.length > 0 ? (
        <PlaylistShelf playlists={playlists} wide={wide} width={contentWidth} columns={frame.layout.size === 'large' ? 3 : 2} />
      ) : null}
    </View>
  );

  if (wide) {
    return (
      <View style={styles.columns}>
        <View style={{ width: cardWidth }}>{hero}</View>
        <View style={styles.main}>{shelves}</View>
      </View>
    );
  }

  return (
    <Stagger style={styles.stack}>
      {hero}
      {shelves}
    </Stagger>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.lg },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: COLUMN_GAP },
  main: { flex: 1, minWidth: 0 },
  cardStats: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border.subtle,
  },
  cardStat: { flex: 1, minWidth: 0, alignItems: 'center' },
  hero: { alignItems: 'center', gap: SPACING.md, padding: SPACING.xl, borderRadius: SIZES.radius.xl },
  names: { gap: SPACING.xxs, alignItems: 'center' },
  genres: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACING.xs },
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
