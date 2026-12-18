import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { useWindowDimensions } from 'react-native';
import * as Yup from 'yup';
import { applyApiError, Form, FormStatus, SubmitButton } from '@/components/form';
import { CatalogPickerField } from '@/components/media/catalog-picker-field';
import { CatalogSearch } from '@/components/media/catalog-search';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/auth-context';
import { useOnboarding } from '@/context/onboarding-context';
import { StepShell, backOr } from '@/features/onboarding/step-shell';
import { useRegister } from '@/hooks/api/use-auth';
import { useSuggestions } from '@/hooks/api/use-library';
import { useCatalogSearch } from '@/hooks/use-catalog-search';
import { SIZES, SPACING } from '@/theme';
import type { ApiError } from '@/types';

type StarterValues = { starterItemIds: string[] };

const STARTER_SCHEMA = Yup.object({
  starterItemIds: Yup.array(Yup.string().required()).min(1, 'Pick at least one title to start your library.').max(30, 'Pick up to 30 for now.'),
});

const StartersStep = (): ReactElement => {
  const { width } = useWindowDimensions();
  const { draft, update } = useOnboarding();
  const { startSession } = useAuth();
  const register = useRegister();
  const { catalog, isIdle, ...search } = useCatalogSearch();
  const suggestions = useSuggestions(draft.favoriteGenres);
  // Until they type, the grid shows popular titles shaped by the genres they picked.
  const picker = isIdle ? { catalog: suggestions, isIdle: false } : { catalog, isIdle };
  const cardWidth = Math.min(width, SIZES.maxContentWidth) - SPACING.lg * 2 - SPACING.xl * 2;

  return (
    <Form<StarterValues>
      initialValues={{ starterItemIds: draft.starterItemIds }}
      validationSchema={STARTER_SCHEMA}
      onSubmit={async (values, helpers) => {
        update({ starterItemIds: values.starterItemIds });

        try {
          const session = await register.mutateAsync({ ...draft, starterItemIds: values.starterItemIds });

          await startSession(session);
          router.replace('/done');
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <StepShell
        step={3}
        total={3}
        mesh="sunrise"
        base="sunrise"
        title="Start your shelves"
        body="Tick a few things you’ve watched or listened to, or search for more. Your picks stay ticked while you search."
        footer={
          <>
            <SubmitButton label="Create my library" />
            <Button label="Back" tone="negative" onPress={() => backOr('/taste')} />
          </>
        }
      >
        <CatalogSearch {...search} source={catalog.data?.meta?.source} attribution={catalog.data?.meta?.attribution} />
        <CatalogPickerField
          name="starterItemIds"
          label={isIdle ? 'Popular right now' : 'Your picks'}
          search={picker} width={cardWidth} columns={width > 520 ? 4 : 3} />
        <FormStatus />
      </StepShell>
    </Form>
  );
};

export default StartersStep;
