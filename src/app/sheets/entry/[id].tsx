import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import Transition from 'react-native-screen-transitions';
import { SubmitButton } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { EntryFields, EntryForm } from '@/components/media/entry-editor';
import { FormSkeleton } from '@/components/skeletons';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/state-views';
import { useLibraryEntry } from '@/hooks/api/use-library';
import { useRemoveFromLibrary } from '@/hooks/use-remove-from-library';
import { SIZES, SPACING } from '@/theme';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

const EntrySheet = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const entry = useLibraryEntry(id);
  const { remove, removingId } = useRemoveFromLibrary();

  if (entry.isLoading) {
    return (
      <SheetContainer snapPoints={SHEET_SNAPS.entry}>
        <SkeletonGroup label="Loading this title" style={styles.content}>
          <View style={styles.loadingHead}>
            <Skeleton width={72} height={72 * SIZES.poster.ratio} radius={SIZES.radius.md} />
            <View style={styles.loadingText}>
              <Skeleton width="80%" height={18} />
              <Skeleton width="50%" height={12} />
            </View>
          </View>
          <FormSkeleton fields={2} />
        </SkeletonGroup>
      </SheetContainer>
    );
  }

  if (entry.isError || !entry.data) {
    return (
      <SheetContainer snapPoints={SHEET_SNAPS.entry} title="Couldn’t open this">
        <ErrorState message={entry.error?.message ?? 'Try again.'} onRetry={() => void entry.refetch()} />
      </SheetContainer>
    );
  }

  const data = entry.data.data;

  return (
    <EntryForm entry={data} onSaved={() => router.back()}>
      <SheetContainer snapPoints={SHEET_SNAPS.entry}>
        <Transition.ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <EntryFields entry={data} />
          <SubmitButton label="Save" />
          <Button
            label="Remove from library"
            tone="negative"
            loading={removingId === data.id}
            onPress={() => void remove(data, { closeCurrent: true })}
          />
        </Transition.ScrollView>
      </SheetContainer>
    </EntryForm>
  );
};

const styles = StyleSheet.create({
  loadingHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  loadingText: { flex: 1, gap: SPACING.sm },
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { gap: SPACING.lg, paddingBottom: SPACING.md },
});

export default withSignedInUser(EntrySheet);
