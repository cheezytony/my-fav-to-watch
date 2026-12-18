import { router } from 'expo-router';
import type { ReactElement } from 'react';
import * as Yup from 'yup';
import { genresFor } from '@/api/catalog-filters';
import { ChipSelectInput, Form, FormField, SubmitButton } from '@/components/form';
import { Button } from '@/components/ui/button';
import { useOnboarding } from '@/context/onboarding-context';
import { StepShell, backOr } from '@/features/onboarding/step-shell';

const TASTE_GENRES = Array.from(new Set(genresFor('all')));

type TasteValues = { favoriteGenres: string[] };

const TASTE_SCHEMA = Yup.object({
  favoriteGenres: Yup.array(Yup.string().required()).min(1, 'Pick at least one so we can suggest a few titles.').max(6, 'Pick up to 6.'),
});

const TasteStep = (): ReactElement => {
  const { draft, update } = useOnboarding();

  return (
    <Form<TasteValues>
      initialValues={{ favoriteGenres: draft.favoriteGenres }}
      validationSchema={TASTE_SCHEMA}
      onSubmit={(values) => {
        update({ favoriteGenres: values.favoriteGenres });
        router.push('/starters');
      }}
    >
      <StepShell
        step={2}
        total={3}
        mesh="marigold"
        base="marigold"
        title="What do you love?"
        body="Pick up to six. They show on your profile and help us suggest titles."
        footer={
          <>
            <SubmitButton label="Continue" />
            <Button label="Back" tone="negative" onPress={() => backOr('/about-you')} />
          </>
        }
      >
        <FormField
          name="favoriteGenres"
          label="Genres"
          input={<ChipSelectInput multiple max={6} options={TASTE_GENRES.map((genre) => ({ value: genre, label: genre }))} />}
        />
      </StepShell>
    </Form>
  );
};

export default TasteStep;
