import { router } from 'expo-router';
import { useFormikContext } from 'formik';
import type { ReactElement } from 'react';
import { Form, FormField, FormStatus, SubmitButton, TextInputField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { useOnboarding } from '@/context/onboarding-context';
import { StepShell, backOr } from '@/features/onboarding/step-shell';
import { PROFILE_SCHEMA } from '@/features/onboarding/schemas';
import { APP_HOST } from '@/config/app-url';
import { fetchHandleAvailability, HANDLE_PATTERN, HANDLE_TAKEN_MESSAGE, useHandleCheck } from '@/hooks/api/use-handle-check';

type ProfileValues = { name: string; handle: string };

/** Tells the person whether the handle is free while they type, before they reach the next step. */
const HandleField = (): ReactElement => {
  const { values } = useFormikContext<ProfileValues>();
  const { handle, query } = useHandleCheck(values.handle);
  const typed = values.handle.trim().toLowerCase();
  const settled = typed === handle && HANDLE_PATTERN.test(handle);
  let hint = `Your public link will be ${APP_HOST}/u/${typed || 'your-handle'}`;

  if (settled && query.isFetching) {
    hint = 'Checking that handle…';
  } else if (settled && query.data?.available === false) {
    hint = HANDLE_TAKEN_MESSAGE;
  } else if (settled && query.data?.available) {
    hint = `@${handle} is free. Your link will be ${APP_HOST}/u/${handle}`;
  }

  return (
    <FormField
      name="handle"
      label="Handle"
      hint={hint}
      input={<TextInputField prefix="@" placeholder="ada.watches" autoCapitalize="none" autoCorrect={false} autoComplete="username" />}
    />
  );
};

const ProfileStep = (): ReactElement => {
  const { draft, update } = useOnboarding();

  return (
    <Form<ProfileValues>
      initialValues={{ name: draft.name, handle: draft.handle }}
      validationSchema={PROFILE_SCHEMA}
      onSubmit={async (values, helpers) => {
        const handle = values.handle.trim().toLowerCase();

        try {
          const { available } = await fetchHandleAvailability(handle);

          if (!available) {
            helpers.setFieldError('handle', HANDLE_TAKEN_MESSAGE);

            return;
          }
        } catch {
          // The check is a courtesy: if it can't run, the account step still refuses a taken handle.
        }

        update({ name: values.name.trim(), handle });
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
        <HandleField />
        <FormStatus />
      </StepShell>
    </Form>
  );
};

export default ProfileStep;
