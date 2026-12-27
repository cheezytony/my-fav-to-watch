import { useFormikContext } from 'formik';
import { KeyRound } from 'lucide-react-native';
import type { ReactElement } from 'react';
import type { FormStatusValue } from '@/components/form';
import { Button } from '@/components/ui/button';
import type { SessionPayload } from '@/context/auth-context';
import { useColors } from '@/context/tone-context';
import { canUsePasskeys, describePasskeyFailure } from '@/features/auth/passkeys';
import { usePasskeySignIn } from '@/hooks/api/use-passkeys';

type Props = { onSignedIn: (session: SessionPayload) => Promise<void> };

/** "Sign in with a passkey" inside the sign-in form, which shows its errors in the form's status line. */
export const PasskeySignInButton = ({ onSignedIn }: Props): ReactElement | null => {
  const colors = useColors();
  const { setStatus, isSubmitting } = useFormikContext();
  const signIn = usePasskeySignIn();

  if (!canUsePasskeys()) {
    return null;
  }

  const onPress = async (): Promise<void> => {
    setStatus(undefined);

    try {
      await onSignedIn(await signIn.run());
    } catch (error) {
      const message = describePasskeyFailure(error);

      if (message) {
        setStatus({ error: message } satisfies FormStatusValue);
      }
    }
  };

  return (
    <Button
      label="Sign in with a passkey"
      tone="light"
      icon={<KeyRound size={18} color={colors.text.primary} />}
      loading={signIn.isPending}
      disabled={isSubmitting}
      onPress={() => void onPress()}
    />
  );
};
