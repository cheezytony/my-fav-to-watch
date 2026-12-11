import { Search } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Chip } from '@/components/ui/chip';
import { COLORS, SIZES, SPACING, TYPOGRAPHY } from '@/theme';
import type { MediaKind } from '@/types';
import { KIND_META } from './kind-meta';

export type KindFilter = MediaKind | 'all';

type CatalogSearchProps = {
  query: string;
  onQuery: (query: string) => void;
  kind: KindFilter;
  onKind: (kind: KindFilter) => void;
};

const KINDS: KindFilter[] = ['all', 'movie', 'show', 'album', 'track'];

/** Search box and kind filter shown above a poster grid. It filters a list, so it is not a form field. */
export const CatalogSearch = ({ query, onQuery, kind, onKind }: CatalogSearchProps): ReactElement => (
  <View style={styles.wrap}>
    <View style={styles.box}>
      <Search size={18} color={COLORS.text.muted} />
      <TextInput
        accessibilityLabel="Search titles, artists or directors"
        value={query}
        onChangeText={onQuery}
        placeholder="Search titles, artists, directors"
        placeholderTextColor={COLORS.text.muted}
        autoCorrect={false}
        returnKeyType="search"
        style={styles.input}
      />
    </View>
    <View style={styles.chips}>
      {KINDS.map((option) => (
        <Chip key={option} label={option === 'all' ? 'All' : KIND_META[option].plural} selected={kind === option} onPress={() => onKind(option)} />
      ))}
    </View>
  </View>
);

const styles = StyleSheet.create({
  wrap: { gap: SPACING.sm },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    height: SIZES.control.md,
    paddingHorizontal: SPACING.md,
    borderRadius: SIZES.radius.pill,
    backgroundColor: COLORS.bg.surface,
  },
  input: { flex: 1, ...TYPOGRAPHY.body, color: COLORS.text.primary, height: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
});
