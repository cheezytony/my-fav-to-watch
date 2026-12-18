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
