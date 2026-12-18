import { router } from 'expo-router';
import type { ReactElement } from 'react';
import * as Yup from 'yup';
import { applyApiError, Form, FormField, FormStatus, SubmitButton, SwitchInput, TextInputField } from '@/components/form';
import { SheetContainer } from '@/components/layout/sheet-container';
import { useAuth, useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { useUpdateMe } from '@/hooks/api/use-people';
import type { ApiError } from '@/types';
import { APP_HOST } from '@/config/app-url';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type ProfileValues = { name: string; bio: string; isProfilePublic: boolean };

const SCHEMA = Yup.object({
  name: Yup.string().trim().required('Your name can’t be empty.').max(60, 'Use up to 60 characters.'),
  bio: Yup.string().max(160, 'Keep it under 160 characters.'),
  isProfilePublic: Yup.boolean(),
});

const EditProfileSheet = (): ReactElement => {
  const user = useCurrentUser();
  const { setUser } = useAuth();
  const { notify } = useSheets();
  const update = useUpdateMe(setUser);

  return (
    <Form<ProfileValues>
      initialValues={{ name: user.name, bio: user.bio, isProfilePublic: user.isProfilePublic }}
      validationSchema={SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          await update.mutateAsync({ name: values.name.trim(), bio: values.bio.trim(), isProfilePublic: values.isProfilePublic });
          router.back();
          notify({ title: 'Profile saved', tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer title="Edit profile" subtitle={`${APP_HOST}/u/${user.handle}`}>
        <FormField name="name" label="Name" input={<TextInputField autoCapitalize="words" autoComplete="name" />} />
        <FormField name="bio" label="Bio" hint="A line about your taste." input={<TextInputField multiline maxLength={160} placeholder="Horror in October, Afrobeats all year." />} />
        <FormField
          name="isProfilePublic"
          label="Public profile"
          input={<SwitchInput description="Anyone with your link or QR code can see your public titles and playlists." />}
        />
        <FormStatus />
        <SubmitButton label="Save changes" />
      </SheetContainer>
    </Form>
  );
};

export default withSignedInUser(EditProfileSheet);
