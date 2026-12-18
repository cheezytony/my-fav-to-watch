import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { act } from 'react';
import { Text } from 'react-native';
import { ROOT_SETTINGS } from '../root-settings';

const routes = {
  _layout: { default: () => <Stack />, unstable_settings: ROOT_SETTINGS },
  index: () => <Text>Gate</Text>,
  'sheets/add-entry': () => <Text>Add to your library</Text>,
};

describe('ROOT_SETTINGS', () => {
  it('puts the gate beneath a sheet opened straight from its link, so closing it has somewhere to go', async () => {
    const screen = await renderRouter(routes, { initialUrl: '/sheets/add-entry' });

    expect(screen).toHavePathname('/sheets/add-entry');
    expect(router.canGoBack()).toBe(true);

    act(() => router.back());

    expect(screen).toHavePathname('/');
  });
});
