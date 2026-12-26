import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { PasskeySignInButton } from '@/components/auth/passkey-sign-in-button';
import { applyApiError, Form, FormField, FormStatus, SubmitButton, TextInputField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { type SessionPayload, useAuth } from '@/context/auth-context';
import { canUsePasskeys } from '@/features/auth/passkeys';
import { openLibrary } from '@/features/invites/open-library';
import { SIGN_IN_SCHEMA } from '@/features/onboarding/schemas';
import { StepShell, backOr } from '@/features/onboarding/step-shell';
import { useLogin } from '@/hooks/api/use-auth';
import type { ApiError } from '@/types';

type SignInValues = { email: string; password: string };

const SignInScreen = (): ReactElement => {
  const { startSession } = useAuth();
  const login = useLogin();

  const finishSignIn = async (session: SessionPayload): Promise<void> => {
    await startSession(session);

    if (router.canDismiss()) {
      router.dismissAll();
    }

    await openLibrary();
  };

  return (
    <Form<SignInValues>
      initialValues={{ email: '', password: '' }}
      validationSchema={SIGN_IN_SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          await finishSignIn(await login.mutateAsync({ email: values.email.trim().toLowerCase(), password: values.password }));
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <StepShell
        mesh="ember"
        base="ember"
        title="Welcome back"
        body={canUsePasskeys() ? 'Use a passkey, or the email and password on your account.' : 'Sign in with the email and password on your account.'}
        footer={
          <>
            <SubmitButton label="Sign in" />
            <PasskeySignInButton onSignedIn={finishSignIn} />
            <Button label="Back" tone="negative" onPress={() => backOr('/welcome')} />
          </>
        }
      >
        <FormField
          name="email"
          label="Email"
          input={<TextInputField placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" />}
        />
        <FormField
          name="password"
          label="Password"
          input={<TextInputField secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" textContentType="password" />}
        />
        <FormStatus />
      </StepShell>
    </Form>
  );
};

export default SignInScreen;
