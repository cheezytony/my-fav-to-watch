import { Trash2 } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { SubmitButton } from '@/components/form';
import { SidePanel } from '@/components/layout/side-panel';
import { FormSkeleton } from '@/components/skeletons';
import { IconButton } from '@/components/ui/icon-button';
import { ErrorState } from '@/components/ui/state-views';
import { useLibraryEntry } from '@/hooks/api/use-library';
import { useRemoveFromLibrary } from '@/hooks/use-remove-from-library';
import { COLORS } from '@/theme';
import { EntryFields, EntryForm } from './entry-editor';

const PANEL_TITLE = 'In your library';

type EntryPanelProps = {
  id: string;
  onClose: () => void;
};

/**
 * A library entry open beside the library table on laptops and bigger screens: the same fields as the
 * entry sheet, with Save and a remove button pinned underneath. Saving keeps the panel open, so the
 * change shows in the table beside it.
 */
export const EntryPanel = ({ id, onClose }: EntryPanelProps): ReactElement => {
  const entry = useLibraryEntry(id);
  const { remove } = useRemoveFromLibrary();

  if (entry.isLoading) {
    return (
      <SidePanel title={PANEL_TITLE} onClose={onClose}>
        <FormSkeleton fields={3} />
      </SidePanel>
    );
  }

  if (entry.isError || !entry.data) {
    return (
      <SidePanel title={PANEL_TITLE} onClose={onClose}>
        <ErrorState message={entry.error?.message ?? 'Try again.'} onRetry={() => void entry.refetch()} />
      </SidePanel>
    );
  }

  const data = entry.data.data;

  const onRemove = async (): Promise<void> => {
    if (await remove(data)) {
      onClose();
    }
  };

  return (
    // A new entry gets a fresh form, so one title's unsaved edits never carry over to the next.
    <EntryForm key={data.id} entry={data} onSaved={() => undefined}>
      <SidePanel
        title={PANEL_TITLE}
        onClose={onClose}
        footer={
          <>
            <View style={styles.save}>
              <SubmitButton label="Save" fullWidth />
            </View>
            <IconButton label="Remove from library" icon={<Trash2 size={18} color={COLORS.action.danger} />} onPress={() => void onRemove()} />
          </>
        }
      >
        <EntryFields entry={data} />
      </SidePanel>
    </EntryForm>
  );
};

const styles = StyleSheet.create({
  save: { flex: 1 },
});
