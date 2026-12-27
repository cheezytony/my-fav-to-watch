import { Redirect } from 'expo-router';
import type { ReactElement } from 'react';
import { BrandMark } from '@/components/brand/brand-mark';
import { MeshBackground } from '@/components/layout/mesh-background';
import { LoadingState } from '@/components/ui/state-views';
import { useAuth } from '@/context/auth-context';
import { CONTAINERS } from '@/theme';
import { View } from 'react-native';

const Gate = (): ReactElement => {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <View style={[CONTAINERS.screen, { justifyContent: 'center', alignItems: 'center' }]}>
        <MeshBackground mesh="sunrise" base="marigold" />
        <BrandMark size={96} animated />
        <LoadingState label="Opening My Fav to Watch" />
      </View>
    );
  }

  return <Redirect href={status === 'signed-in' ? '/library' : '/welcome'} />;
};

export default Gate;
