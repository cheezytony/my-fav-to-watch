import { useFormikContext } from 'formik';
import type { ReactElement } from 'react';
import { recallItems } from '@/api/item-memory';
import { MediaLinksSection } from './media-links';

/** Where to play the picked title, once exactly one is picked. */
export const PickedItemLinks = ({ name }: { name: string }): ReactElement | null => {
  const { values } = useFormikContext<Record<string, unknown>>();
  const ids = values[name];
  const [item] = Array.isArray(ids) && ids.length === 1 && typeof ids[0] === 'string' ? recallItems([ids[0]]) : [];

  return item ? <MediaLinksSection key={item.id} item={item} /> : null;
};
