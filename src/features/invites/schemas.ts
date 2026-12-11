import * as Yup from 'yup';

export const JOIN_SCHEMA = Yup.object({
  code: Yup.string()
    .trim()
    .required('Type the code your friend sent you.')
    .matches(/^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/, 'Codes look like ABCD-1234.'),
});
