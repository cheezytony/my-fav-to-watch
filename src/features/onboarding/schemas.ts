import * as Yup from 'yup';

export const PROFILE_SCHEMA = Yup.object({
  name: Yup.string().trim().required('Tell us what to call you.').max(60, 'Use up to 60 characters.'),
  handle: Yup.string()
    .trim()
    .lowercase()
    .required('Pick a handle for your public profile.')
    .matches(/^[a-z0-9_.]{3,24}$/, 'Use 3 to 24 letters, numbers, dots or underscores.'),
  email: Yup.string().trim().required('Add an email so you can get back in.').email('That email doesn’t look right.'),
});
