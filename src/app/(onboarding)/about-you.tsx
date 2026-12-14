import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { Form, FormField, FormStatus, SubmitButton, TextInputField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { useOnboarding } from '@/context/onboarding-context';
import { StepShell, backOr } from '@/features/onboarding/step-shell';
import { PROFILE_SCHEMA } from '@/features/onboarding/schemas';

type ProfileValues = { name: string; handle: string; email: string };

const ProfileStep = (): ReactElement => {
  const { draft, update } = useOnboarding();

  return (
    <Form<ProfileValues>
      initialValues={{ name: draft.name, handle: draft.handle, email: draft.email }}
      validationSchema={PROFILE_SCHEMA}
      onSubmit={(values) => {
        update({ name: values.name.trim(), handle: values.handle.trim().toLowerCase(), email: values.email.trim() });
        router.push('/taste');
      }}
    >
      <StepShell
        step={1}
        total={3}
        mesh="ember"
        base="ember"
        title="Let’s set up your profile"
        body="This is what friends see when you share your library."
        footer={
          <>
            <SubmitButton label="Continue" />
            <Button label="Back" tone="negative" onPress={() => backOr('/welcome')} />
          </>
        }
      >
        <FormField name="name" label="Your name" input={<TextInputField placeholder="Ada Obi" autoComplete="name" autoCapitalize="words" />} />
        <FormField
          name="handle"
          label="Handle"
          hint="Your public link will be myfavtowatch.app/u/your-handle"
          input={<TextInputField prefix="@" placeholder="ada.watches" autoCapitalize="none" autoCorrect={false} autoComplete="username" />}
        />
        <FormField
          name="email"
          label="Email"
          input={<TextInputField placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />}
        />
        <FormStatus />
      </StepShell>
    </Form>
  );
};

export default ProfileStep;
