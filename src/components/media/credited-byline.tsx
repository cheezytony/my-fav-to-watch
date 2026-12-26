import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import type { Credit } from '@/api/browse-api';
import { AppText } from '@/components/ui/app-text';
import { creditRoute } from '@/features/browse/browse-routes';
import { bylineParts } from '@/features/browse/credits';
import { COLORS } from '@/theme';
import type { MediaItem } from '@/types';
import { itemByline } from './kind-meta';

/**
 * The line under a title's name. For music, each credited artist in it is its own link to their
 * page, features included; anything else reads as plain text.
 */
export const CreditedByline = ({ item, people }: { item: MediaItem; people: Credit[] }): ReactElement | null => {
  const plain = itemByline(item);
  const music = item.kind === 'album' || item.kind === 'track';
  const parts = music ? bylineParts(item.creator, people) : [];

  if (!parts.some((part) => part.credit)) {
    return plain ? (
      <AppText variant="body" color={COLORS.text.secondary}>
        {plain}
      </AppText>
    ) : null;
  }

  return (
    <AppText variant="body" color={COLORS.text.secondary}>
      {parts.map((part, index) =>
        part.credit ? (
          <AppText
            key={`${part.credit.id}-${index}`}
            variant="body"
            color={COLORS.text.accent}
            style={styles.link}
            accessibilityRole="link"
            accessibilityHint={`Opens ${part.credit.name}’s page`}
            suppressHighlighting
            onPress={() => part.credit && router.push(creditRoute(part.credit))}
          >
            {part.text}
          </AppText>
        ) : (
          part.text
        ),
      )}
      {item.kind === 'track' && item.album ? ` · ${item.album}` : null}
    </AppText>
  );
};

const styles = StyleSheet.create({
  link: { fontWeight: '600' },
});
