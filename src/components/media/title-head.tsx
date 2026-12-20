import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { COLORS, SPACING } from '@/theme';
import type { MediaItem } from '@/types';
import { itemByline, KIND_META } from './kind-meta';
import { Poster } from './poster';

/** The top of a title's sheet: the cover, the name, who made it, and its kind and year. */
export const TitleHead = ({ item }: { item: MediaItem }): ReactElement => (
  <View style={styles.head}>
    <Poster item={item} width={72} />
    <View style={styles.flex}>
      <AppText variant="heading" accessibilityRole="header">
        {item.title}
      </AppText>
      <AppText variant="body" color={COLORS.text.secondary}>
        {itemByline(item)}
      </AppText>
      <AppText variant="caption" color={COLORS.text.muted}>
        {[KIND_META[item.kind].label, String(item.year), item.detail].filter(Boolean).join(' · ')}
      </AppText>
    </View>
  </View>
);

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: SPACING.md, alignItems: 'center' },
  flex: { flex: 1, gap: 2 },
});
