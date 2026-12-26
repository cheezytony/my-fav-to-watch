import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { applyApiError, Form, FormField, FormStatus, SegmentedInput, SubmitButton, TextInputField } from '@/components/form';
import { ShareIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { FormSkeleton } from '@/components/skeletons';
import { SkeletonGroup } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/state-views';
import { useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { useGroup, useUpdateGroup } from '@/hooks/api/use-groups';
import type { ApiError, Visibility } from '@/types';
import { GROUP_SCHEMA } from '@/features/groups/schemas';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type GroupValues = { name: string; description: string; visibility: Visibility };

const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public' },
];

/** Renames a group or changes its description. Only the owner also picks who can see it. */
const EditGroupSheet = (): ReactElement => {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const user = useCurrentUser();
  const { notify } = useSheets();
  const group = useGroup(id);
  const update = useUpdateGroup();
  const data = group.data?.data;

  if (!data) {
    return (
      <SheetContainer title="Edit group">
        {group.isError ? <ErrorState message={group.error.message} onRetry={() => void group.refetch()} /> : <SkeletonGroup label="Loading group"><FormSkeleton fields={2} /></SkeletonGroup>}
      </SheetContainer>
    );
  }

  const isOwner = data.owner.id === user.id;

  return (
    <Form<GroupValues>
      initialValues={{ name: data.name, description: data.description, visibility: data.visibility }}
      validationSchema={GROUP_SCHEMA}
      onSubmit={async (values, helpers) => {
        try {
          await update.mutateAsync({
            id: data.id,
            name: values.name.trim(),
            description: values.description.trim(),
            ...(isOwner ? { visibility: values.visibility } : {}),
          });
          router.back();
          notify({ title: 'Group saved', tone: 'success' });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer illustration={<ShareIllustration size={110} />} title="Edit group" subtitle="Everyone in the group sees the new name.">
        <FormField name="name" label="Name" input={<TextInputField placeholder="House 14" autoCapitalize="words" />} />
        <FormField name="description" label="Description" input={<TextInputField multiline placeholder="Who’s in it?" maxLength={160} />} />
        {isOwner ? <FormField name="visibility" label="Who can see it" input={<SegmentedInput options={VISIBILITY_OPTIONS} />} /> : null}
        <FormStatus />
        <SubmitButton label="Save changes" />
      </SheetContainer>
    </Form>
  );
};

export default withSignedInUser(EditGroupSheet);
