import * as Yup from 'yup';
import type { EntryStatus } from '@/types';
import { MAX_PICKS } from '@/features/catalog/picks';

/** The ways of having watched or heard something. `unwatched` has its own button, not a segment. */
export const STATUS_OPTIONS: { value: EntryStatus; label: string }[] = [
  { value: 'finished', label: 'Finished' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'on-repeat', label: 'On repeat' },
];

/** Adding starts at "Not yet", so a title only counts as watched or heard when the person says so. */
export const ADD_STATUS_OPTIONS: { value: EntryStatus; label: string }[] = [{ value: 'unwatched', label: 'Not yet' }, ...STATUS_OPTIONS];

export const DEFAULT_ADD_STATUS: EntryStatus = 'unwatched';

export const ENTRY_SCHEMA = Yup.object({
  itemIds: Yup.array(Yup.string().required()).length(1, 'Pick a title.'),
  status: Yup.mixed<EntryStatus>().oneOf(['finished', 'in-progress', 'on-repeat', 'unwatched']).required(),
  rating: Yup.number().min(0).max(5),
  note: Yup.string().max(280, 'Keep notes under 280 characters.'),
  isPublic: Yup.boolean(),
});

/** Adding takes one or more titles; the other fields go on each of them. */
export const ADD_ENTRIES_SCHEMA = ENTRY_SCHEMA.shape({
  itemIds: Yup.array(Yup.string().required())
    .min(1, 'Pick at least one title.')
    .max(MAX_PICKS, `Pick up to ${MAX_PICKS} titles at a time.`),
});
