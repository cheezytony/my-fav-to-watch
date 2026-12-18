import { Redirect, useLocalSearchParams } from 'expo-router';
import { type ReactElement, useEffect } from 'react';
import { View } from 'react-native';
import { LoadingState } from '@/components/ui/state-views';
import { useAuth } from '@/context/auth-context';
import { savePendingInvite } from '@/features/invites/pending-invite';
import { CONTAINERS } from '@/theme';

/**
 * Invite links (https://…/join/CODE, as in the QR codes) open the join sheet. Someone without a
 * profile yet sets one up first, and the invite is waiting for them at the end.
 */
const JoinLink = (): ReactElement => {
  const { code = '' } = useLocalSearchParams<{ code: string }>();
  const { status } = useAuth();

  useEffect(() => {
    if (status === 'guest' && code) {
      void savePendingInvite(code);
    }
  }, [code, status]);

  if (status === 'loading') {
    return (
      <View style={[CONTAINERS.screen, { justifyContent: 'center' }]}>
        <LoadingState label="Opening the invite" />
      </View>
    );
  }

  if (status === 'guest') {
    return <Redirect href="/welcome" />;
  }

  return <Redirect href={{ pathname: '/sheets/join', params: { code } }} />;
};

export default JoinLink;
