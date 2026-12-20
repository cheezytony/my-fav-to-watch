import { useFormikContext } from 'formik';
import type { ReactElement } from 'react';
import { SubmitButton } from './submit-button';

type PickCountButtonProps = {
  /** The form field that holds the picked ids. */
  name: string;
  /** The button's words for a number of picks, such as "Add 12 to playlist". */
  label: (count: number) => string;
};

/** A submit button that says how many titles it will send. */
export const PickCountButton = ({ name, label }: PickCountButtonProps): ReactElement => {
  const { values } = useFormikContext<Record<string, unknown>>();
  const picked = values[name];

  return <SubmitButton label={label(Array.isArray(picked) ? picked.length : 0)} />;
};
