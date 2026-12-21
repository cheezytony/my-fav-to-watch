import type { Visibility } from '@/types';
import * as Yup from 'yup';

export const GROUP_SCHEMA = Yup.object({
  name: Yup.string().trim().required('Give the group a name.').max(60, 'Use up to 60 characters.'),
  description: Yup.string().max(160, 'Keep it under 160 characters.'),
  visibility: Yup.mixed<Visibility>().oneOf(['public', 'private']).required(),
});
