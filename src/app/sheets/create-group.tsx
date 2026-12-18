import { router } from 'expo-router';
import type { ReactElement } from 'react';
import * as Yup from 'yup';
import { applyApiError, Form, FormField, FormStatus, SegmentedInput, SubmitButton, TextInputField } from '@/components/form';
import { ShareIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { useSheets } from '@/context/sheet-context';
import { useCreateGroup } from '@/hooks/api/use-groups';
import type { ApiError, Visibility } from '@/types';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type GroupValues = { name: string; description: string; visibility: Visibility };

const SCHEMA = Yup.object({
  name: Yup.string().trim().required('Give the group a name.').max(60, 'Use up to 60 characters.'),
  description: Yup.string().max(160, 'Keep it under 160 characters.'),
  visibility: Yup.mixed<Visibility>().oneOf(['public', 'private']).required(),
});

const CreateGroupSheet = (): ReactElement => {
  const { notify } = useSheets();
  const create = useCreateGroup();

  return (
    <Form<GroupValues>
      initialValues={{ name: '', description: '', visibility: 'private' }}
      validationSchema={SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          const group = await create.mutateAsync({ name: values.name.trim(), description: values.description.trim(), visibility: values.visibility });

          router.replace({ pathname: '/group/[id]', params: { id: group.id } });
          notify({ title: 'Group made', body: 'Share the code so friends can join.', tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer illustration={<ShareIllustration size={130} />} title="New group" subtitle="A group keeps your circle and its playlists together.">
        <FormField name="name" label="Name" input={<TextInputField placeholder="House 14" autoCapitalize="words" />} />
        <FormField name="description" label="Description" input={<TextInputField multiline placeholder="Who’s in it?" maxLength={160} />} />
        <FormField
          name="visibility"
          label="Who can see it"
          input={
            <SegmentedInput
              options={[
                { value: 'private', label: 'Private' },
                { value: 'public', label: 'Public' },
              ]}
            />
          }
        />
        <FormStatus />
        <SubmitButton label="Create group" />
      </SheetContainer>
    </Form>
  );
};

export default withSignedInUser(CreateGroupSheet);
