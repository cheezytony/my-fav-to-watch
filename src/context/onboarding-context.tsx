import { createContext, type ReactElement, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';

export type OnboardingDraft = {
  name: string;
  handle: string;
  email: string;
  favoriteGenres: string[];
  starterItemIds: string[];
};

type OnboardingContextValue = {
  draft: OnboardingDraft;
  update: (patch: Partial<OnboardingDraft>) => void;
};

const EMPTY_DRAFT: OnboardingDraft = { name: '', handle: '', email: '', favoriteGenres: [], starterItemIds: [] };

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

/** Holds the multi-step sign-up while the person moves between onboarding screens. */
export const OnboardingProvider = ({ children }: { children: ReactNode }): ReactElement => {
  const [draft, setDraft] = useState<OnboardingDraft>(EMPTY_DRAFT);

  const update = useCallback((patch: Partial<OnboardingDraft>): void => {
    setDraft((current) => ({ ...current, ...patch }));
  }, []);

  const value = useMemo(() => ({ draft, update }), [draft, update]);

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
};

export const useOnboarding = (): OnboardingContextValue => {
  const context = useContext(OnboardingContext);

  if (!context) {
    throw new Error('useOnboarding must be used inside <OnboardingProvider>.');
  }

  return context;
};
