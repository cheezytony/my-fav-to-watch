import { Formik, type FormikConfig, type FormikHelpers, type FormikValues } from 'formik';
import type { ReactElement, ReactNode } from 'react';
import type { ApiError } from '@/types';
import { FormFocusProvider } from './form-focus-context';

type FormProps<Values extends FormikValues> = Omit<FormikConfig<Values>, 'children' | 'component' | 'render'> & {
  children: ReactNode;
};

export type FormStatusValue = { error?: string; success?: string } | undefined;

export const Form = <Values extends FormikValues>({ children, ...config }: FormProps<Values>): ReactElement => (
  <Formik<Values> validateOnBlur validateOnChange={false} {...config}>
    {() => <FormFocusProvider>{children}</FormFocusProvider>}
  </Formik>
);

/** Puts an API error on the form: field messages beside their fields, the summary above the button. */
export const applyApiError = <Values,>(helpers: FormikHelpers<Values>, error: ApiError): void => {
  if (error.details) {
    helpers.setErrors(error.details as Parameters<FormikHelpers<Values>['setErrors']>[0]);
  }

  helpers.setStatus({ error: error.message } satisfies FormStatusValue);
};
