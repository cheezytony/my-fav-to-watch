import { router } from 'expo-router';
import { ChevronRight, Disc3 } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { FadeIn } from '@/components/motion/fade-in';
import { ChipRowSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { creditRoute, titleRoute } from '@/features/browse/browse-routes';
import { peopleHeading } from '@/features/browse/credits';
import { useTitleDetails } from '@/hooks/api/use-browse';
import { COLORS, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import { CreditAvatar } from './credit-avatar';

/** Chips shown at most in a sheet; the title's page lists everyone. */
const MAX_CHIPS = 8;

/**
 * The people behind a title as chips that open their pages, the album a track is on, and a link to
 * the title's own page with its full credits or tracklist. Stays quiet if the credits can't load.
 */
export const TitlePeopleLinks = ({ item }: { item: MediaItem }): ReactElement | null => {
  const details = useTitleDetails(item);

  if (details.isLoading) {
    return <ChipRowSkeleton label={item.kind === 'album' || item.kind === 'track' ? 'Finding the artists' : 'Finding the cast and crew'} />;
  }

  const people = details.data?.people.slice(0, MAX_CHIPS) ?? [];
  const album = details.data?.album;

  return (
    <FadeIn style={styles.section}>
      {people.length ? (
        <AppText variant="subheading" accessibilityRole="header">
          {peopleHeading(item.kind)}
        </AppText>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {people.map((credit) => (
          <Chip
            key={`${credit.id}-${credit.role}`}
            label={credit.name}
            icon={<CreditAvatar id={credit.id} name={credit.name} size={22} />}
            onPress={() => router.push(creditRoute(credit))}
          />
        ))}
        {album ? (
          <Chip
            label={`Album: ${album.title}`}
            icon={<Disc3 size={16} color={COLORS.text.secondary} />}
            onPress={() => router.push({ pathname: '/title/[id]', params: { id: album.id, title: album.title, ...(item.creator ? { creator: item.creator } : {}) } })}
          />
        ) : null}
        <Chip
          label={item.kind === 'album' ? 'Tracklist and more' : 'More about it'}
          icon={<ChevronRight size={16} color={COLORS.text.secondary} />}
          onPress={() => router.push(titleRoute(item))}
        />
      </ScrollView>
    </FadeIn>
  );
};

const styles = StyleSheet.create({
  section: { gap: SPACING.sm },
  chips: { gap: SPACING.sm, paddingRight: SPACING.md },
});
