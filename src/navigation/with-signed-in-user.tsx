import { Redirect } from 'expo-router';
import type { ComponentType, ReactElement } from 'react';
import { View } from 'react-native';
import { LoadingState } from '@/components/ui/state-views';
import { useAuth } from '@/context/auth-context';
import { CONTAINERS } from '@/theme';

/**
 * Wraps a route that needs a signed-in user. After a web refresh the stored session is read
 * asynchronously, so the route waits for it, and a visitor without one goes to the welcome screen.
 */
export const withSignedInUser = <P extends object>(Screen: ComponentType<P>): ComponentType<P> => {
  const SignedInScreen = (props: P): ReactElement => {
    const { status, user } = useAuth();

    if (status === 'loading') {
      return (
        <View style={[CONTAINERS.screen, { justifyContent: 'center' }]}>
          <LoadingState />
        </View>
      );
    }

    if (!user) {
      return <Redirect href="/welcome" />;
    }

    return <Screen {...props} />;
  };

  SignedInScreen.displayName = `withSignedInUser(${Screen.displayName ?? Screen.name ?? 'Screen'})`;

  return SignedInScreen;
};
