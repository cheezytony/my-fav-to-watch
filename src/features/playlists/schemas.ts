import type { Visibility } from '@/types';
import * as Yup from 'yup';

export const PLAYLIST_SCHEMA = Yup.object({
  title: Yup.string().trim().required('Give the playlist a name.').max(60, 'Use up to 60 characters.'),
  description: Yup.string().max(160, 'Keep it under 160 characters.'),
  visibility: Yup.mixed<Visibility>().oneOf(['public', 'private']).required(),
});

/** Renaming a playlist or changing its description. Who sees it stays a switch on the playlist itself. */
export const PLAYLIST_DETAILS_SCHEMA = PLAYLIST_SCHEMA.pick(['title', 'description']);
