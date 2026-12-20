import * as Yup from 'yup';

export const PROFILE_SCHEMA = Yup.object({
  name: Yup.string().trim().required('Tell us what to call you.').max(60, 'Use up to 60 characters.'),
  handle: Yup.string()
    .trim()
    .lowercase()
    .required('Pick a handle for your public profile.')
    .matches(/^[a-z0-9_.]{3,24}$/, 'Use 3 to 24 letters, numbers, dots or underscores.'),
});

export const PASSWORD_MIN = 8;

const EMAIL = Yup.string().trim().required('Enter your email.').email('That email doesn’t look right.').max(254, 'Use up to 254 characters.');

export const SIGN_IN_SCHEMA = Yup.object({
  email: EMAIL,
  password: Yup.string().required('Enter your password.'),
});

export const ACCOUNT_SCHEMA = Yup.object({
  email: EMAIL,
  password: Yup.string()
    .required('Choose a password.')
    .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
    .max(128, 'Use up to 128 characters.'),
  confirmPassword: Yup.string()
    .required('Type the password again.')
    .oneOf([Yup.ref('password')], 'The passwords don’t match.'),
});

/** Genres are optional: none still gets popular suggestions on the next step. */
export const TASTE_SCHEMA = Yup.object({
  favoriteGenres: Yup.array(Yup.string().required()).default([]),
});

/** The server takes up to 30 starter titles; none is fine and leaves the library empty. */
export const STARTER_MAX = 30;

export const STARTER_SCHEMA = Yup.object({
  starterItemIds: Yup.array(Yup.string().required()).default([]).max(STARTER_MAX, `Pick up to ${STARTER_MAX} for now.`),
});
