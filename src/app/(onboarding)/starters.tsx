import { router } from 'expo-router';
import { type ReactElement, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import * as Yup from 'yup';
import { applyApiError, Form, FormField, FormStatus, PosterPickerInput, SubmitButton } from '@/components/form';
import { Segmented } from '@/components/ui/segmented';
import { Button } from '@/components/ui/button';
import { LoadingState, ErrorState } from '@/components/ui/state-views';
import { useAuth } from '@/context/auth-context';
import { useOnboarding } from '@/context/onboarding-context';
import { StepShell, backOr } from '@/features/onboarding/step-shell';
import { useRegister } from '@/hooks/api/use-auth';
import { useCatalog } from '@/hooks/api/use-library';
import { SIZES, SPACING } from '@/theme';
import type { MediaItem } from '@/types';

type StarterValues = { starterItemIds: string[] };
type Shelf = 'watch' | 'listen';

const STARTER_SCHEMA = Yup.object({
  starterItemIds: Yup.array(Yup.string().required()).min(3, 'Pick at least 3 to start your library.'),
});

/** Puts titles that match the person's genres first. */
const rankByTaste = (items: MediaItem[], genres: string[]): MediaItem[] =>
  [...items].sort((a, b) => {
    const score = (item: MediaItem): number => item.genres.filter((genre) => genres.includes(genre)).length;

    return score(b) - score(a);
  });

const StartersStep = (): ReactElement => {
  const { width } = useWindowDimensions();
  const { draft, update } = useOnboarding();
  const { startSession } = useAuth();
  const register = useRegister();
  const [shelf, setShelf] = useState<Shelf>('watch');
  const catalog = useCatalog('', 'all');
  const cardWidth = Math.min(width, SIZES.maxContentWidth) - SPACING.lg * 2 - SPACING.xl * 2;

  const items = useMemo(() => {
    const all = catalog.data?.data ?? [];
    const onShelf = all.filter((item) => (shelf === 'watch' ? item.kind === 'movie' || item.kind === 'show' : item.kind === 'album' || item.kind === 'track'));

    return rankByTaste(onShelf, draft.favoriteGenres).slice(0, 12);
  }, [catalog.data, shelf, draft.favoriteGenres]);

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
          applyApiError(helpers, error as Parameters<typeof applyApiError>[1]);
        }
      }}
    >
      <StepShell
        step={3}
        total={3}
        mesh="sunrise"
        base="sunrise"
        title="Start your shelves"
        body="Tick a few things you’ve already watched or listened to. Mix both shelves if you like."
        footer={
          <>
            <SubmitButton label="Create my library" />
            <Button label="Back" tone="negative" onPress={() => backOr('/taste')} />
          </>
        }
      >
        <Segmented<Shelf>
          accessibilityLabel="Shelf"
          value={shelf}
          onChange={setShelf}
          options={[
            { value: 'watch', label: 'Watched' },
            { value: 'listen', label: 'Listened' },
          ]}
        />
        {catalog.isLoading ? <LoadingState label="Finding titles" /> : null}
        {catalog.isError ? <ErrorState message={catalog.error.message} onRetry={() => void catalog.refetch()} /> : null}
        {catalog.data ? (
          <FormField name="starterItemIds" label="Your picks" input={<PosterPickerInput items={items} width={cardWidth} columns={width > 520 ? 4 : 3} />} />
        ) : null}
        <FormStatus />
      </StepShell>
    </Form>
  );
};

export default StartersStep;
