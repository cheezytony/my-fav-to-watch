import { Redirect } from 'expo-router';
import type { ReactElement } from 'react';
import { MeshBackground } from '@/components/layout/mesh-background';
import { LoadingState } from '@/components/ui/state-views';
import { useAuth } from '@/context/auth-context';
import { CONTAINERS } from '@/theme';
import { View } from 'react-native';

const Gate = (): ReactElement => {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <View style={[CONTAINERS.screen, { justifyContent: 'center' }]}>
        <MeshBackground mesh="sunrise" base="marigold" />
        <LoadingState label="Opening My Fav to Watch" />
      </View>
    );
  }

  return <Redirect href={status === 'signed-in' ? '/library' : '/welcome'} />;
};

export default Gate;
