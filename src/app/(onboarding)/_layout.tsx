import type { ReactElement } from 'react';
import { BlankStack } from 'react-native-screen-transitions/expo-router';
import { OnboardingProvider } from '@/context/onboarding-context';
import { riseTransition } from '@/navigation/transitions';

const OnboardingLayout = (): ReactElement => (
  <OnboardingProvider>
    <BlankStack screenOptions={riseTransition()}>
      <BlankStack.Screen name="welcome" options={{ ...riseTransition(), experimental_animateOnInitialMount: true }} />
      <BlankStack.Screen name="about-you" />
      <BlankStack.Screen name="taste" />
      <BlankStack.Screen name="starters" />
      <BlankStack.Screen name="sign-in" />
      <BlankStack.Screen name="done" options={{ ...riseTransition(), gestureEnabled: false }} />
    </BlankStack>
  </OnboardingProvider>
);

export default OnboardingLayout;
