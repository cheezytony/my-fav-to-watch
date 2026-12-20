import { useFormikContext } from 'formik';
import type { ReactElement } from 'react';
import { SubmitButton } from '@/components/form';
import { addButtonLabel } from '@/features/library/add-entries';

/** The add to library button, with how many titles it will add once more than one is picked. */
export const AddEntriesButton = ({ name }: { name: string }): ReactElement => {
  const { values } = useFormikContext<Record<string, unknown>>();
  const picked = values[name];

  return <SubmitButton label={addButtonLabel(Array.isArray(picked) ? picked.length : 0)} />;
};
