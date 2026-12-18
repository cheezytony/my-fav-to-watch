import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { applyApiError, Form, FormField, FormStatus, SubmitButton, TextInputField } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { useAuth, useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { ACCOUNT_SCHEMA, PASSWORD_MIN } from '@/features/onboarding/schemas';
import { useCreateAccount } from '@/hooks/api/use-auth';
import type { ApiError } from '@/types';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type AccountValues = { email: string; password: string; confirmPassword: string };

/** Adds an email and password to a profile that so far lives only on this device. */
const CreateAccountSheet = (): ReactElement => {
  const user = useCurrentUser();
  const { setUser } = useAuth();
  const { notify } = useSheets();
  const create = useCreateAccount(setUser);

  return (
    <Form<AccountValues>
      initialValues={{ email: user.email ?? '', password: '', confirmPassword: '' }}
      validationSchema={ACCOUNT_SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          const saved = await create.mutateAsync({ email: values.email.trim().toLowerCase(), password: values.password });

          router.back();
          notify({ title: 'Account created', body: `Sign in with ${saved.email ?? values.email.trim()} on any device.`, tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer title="Create an account" subtitle={`Keep @${user.handle} and sign in on your other devices.`}>
        <FormField
          name="email"
          label="Email"
          input={<TextInputField placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" />}
        />
        <FormField
          name="password"
          label="Password"
          hint={`At least ${PASSWORD_MIN} characters.`}
          input={<TextInputField secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword" />}
        />
        <FormField
          name="confirmPassword"
          label="Type it again"
          input={<TextInputField secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword" />}
        />
        <FormStatus />
        <SubmitButton label="Create account" />
      </SheetContainer>
    </Form>
  );
};

export default withSignedInUser(CreateAccountSheet);
