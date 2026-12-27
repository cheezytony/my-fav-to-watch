import { StatusBar } from 'expo-status-bar';
import type { ReactElement } from 'react';
import { BlankStack } from 'react-native-screen-transitions/expo-router';
import { OnboardingProvider } from '@/context/onboarding-context';
import { ToneProvider } from '@/context/tone-context';
import { riseTransition } from '@/navigation/transitions';

/** Onboarding keeps the light cream look over the sunrise meshes; the rest of the app is dark glass. */
const OnboardingLayout = (): ReactElement => (
  <ToneProvider tone="light">
    <OnboardingProvider>
      <StatusBar style="dark" />
      <BlankStack screenOptions={riseTransition()}>
        <BlankStack.Screen name="welcome" options={{ ...riseTransition(), experimental_animateOnInitialMount: true }} />
        <BlankStack.Screen name="about-you" />
        <BlankStack.Screen name="taste" />
        <BlankStack.Screen name="starters" />
        <BlankStack.Screen name="sign-in" />
        <BlankStack.Screen name="done" options={{ ...riseTransition(), gestureEnabled: false }} />
      </BlankStack>
    </OnboardingProvider>
  </ToneProvider>
);

export default OnboardingLayout;
