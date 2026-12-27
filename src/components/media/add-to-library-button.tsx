import { Check, Plus } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { useQuickAdd } from '@/hooks/use-quick-add';
import { COLORS, SPACING } from '@/theme';
import type { LibraryEntry, MediaItem } from '@/types';
import { statusLabel } from './kind-meta';

type AddToLibraryButtonProps = {
  item: MediaItem;
  /** The person's library entry for the title, when it is already in their library. */
  entry: LibraryEntry | undefined;
  onOpenEntry: (entry: LibraryEntry) => void;
};

/**
 * Adds the title to the library in one tap, with a spinner while it goes in. Once it is in, the
 * button opens its library entry, where the status, rating and note can change.
 */
export const AddToLibraryButton = ({ item, entry, onOpenEntry }: AddToLibraryButtonProps): ReactElement => {
  const { state, add } = useQuickAdd(item);
  const justAdded = state.kind === 'added' ? state.entry : undefined;
  const inLibrary = entry ?? justAdded;

  if (inLibrary) {
    return (
      <View style={styles.stack}>
        <Button label="Open in your library" tone="positive" size="md" onPress={() => onOpenEntry(inLibrary)} />
        {justAdded ? (
          <AppText variant="caption" color={COLORS.text.secondary} align="center" accessibilityLiveRegion="polite">
            {`Added to your library as ${statusLabel(justAdded.status, item.kind).toLowerCase()}.`}
          </AppText>
        ) : null}
      </View>
    );
  }

  if (state.kind === 'held') {
    return (
      <View style={styles.stack}>
        <Button label="Added" tone="light" size="md" disabled icon={<Check size={18} color={COLORS.text.primary} />} accessibilityLabel={`${item.title} added to your library`} />
      </View>
    );
  }

  if (state.kind === 'already') {
    return (
      <View style={styles.stack}>
        <Button label="In your library" tone="light" size="md" disabled icon={<Check size={18} color={COLORS.text.primary} />} />
        <AppText variant="caption" color={COLORS.text.secondary} align="center" accessibilityLiveRegion="polite">
          It was already in your library.
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <Button
        label="Add to library"
        tone="positive"
        size="md"
        loading={state.kind === 'adding'}
        icon={<Plus size={18} color={COLORS.text.onColor} />}
        accessibilityLabel={`Add ${item.title} to your library`}
        onPress={add}
      />
      {state.kind === 'failed' ? (
        <AppText variant="caption" color={COLORS.action.danger} align="center" accessibilityLiveRegion="polite">
          {state.message}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  stack: { gap: SPACING.xxs },
});
