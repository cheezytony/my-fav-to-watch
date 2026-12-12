import { Search } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { COLORS, SIZES, SPACING, TYPOGRAPHY } from '@/theme';
import type { CatalogSource, MediaKind } from '@/types';
import { KIND_META } from './kind-meta';

export type KindFilter = MediaKind | 'all';

type CatalogSearchProps = {
  query: string;
  onQuery: (query: string) => void;
  kind: KindFilter;
  onKind: (kind: KindFilter) => void;
  /** Where the shown results came from, when known. */
  source?: CatalogSource;
  /** The catalog service's credit line, shown under its results. */
  attribution?: string;
};

const SOURCE_LABEL: Partial<Record<CatalogSource, string>> = {
  api: 'Results from TMDB and MusicBrainz',
  live: 'Results from the live catalog',
};

const KINDS: KindFilter[] = ['all', 'movie', 'show', 'album', 'track'];

/** Search box and kind filter shown above a poster grid. It filters a list, so it is not a form field. */
export const CatalogSearch = ({ query, onQuery, kind, onKind, source, attribution }: CatalogSearchProps): ReactElement => (
  <View style={styles.wrap}>
    <View style={styles.box}>
      <Search size={18} color={COLORS.text.muted} />
      <TextInput
        accessibilityLabel="Search titles, artists, actors or directors"
        value={query}
        onChangeText={onQuery}
        placeholder="Search titles, artists, actors"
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
    {source && SOURCE_LABEL[source] && query.trim() ? (
      <View style={styles.live} accessibilityLiveRegion="polite">
        <View style={styles.dot} />
        <AppText variant="caption" color={COLORS.text.secondary} style={styles.liveText}>
          {source === 'api' && attribution ? attribution : SOURCE_LABEL[source]}
        </AppText>
      </View>
    ) : null}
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
  live: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.action.positive },
  liveText: { flexShrink: 1 },
});
