import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { type ReactElement, useEffect } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BlankStack } from 'react-native-screen-transitions/expo-router';
import { watchAppFocus } from '@/api/app-focus';
import { CACHE_BUSTER, CACHE_MAX_AGE, queryClient, queryPersister, shouldKeepOnDevice } from '@/api/query-client';
import { registerServiceWorker } from '@/config/service-worker';
import { lockWebViewport } from '@/config/web-viewport';
import { UndoToasts } from '@/components/ui/undo-toasts';
import { AuthProvider } from '@/context/auth-context';
import { SheetProvider } from '@/context/sheet-context';
import { pushTransition, sheetTransition } from '@/navigation/transitions';
import { ROOT_SETTINGS } from '@/navigation/root-settings';
import { SHEET_SNAPS } from '@/navigation/sheet-snaps';
import { COLORS } from '@/theme';
import { FONT_ASSETS } from '@/theme/font-assets';

const loadWebFonts = (): void => {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById('my-fav-to-watch-fonts')) {
    return;
  }

  const link = document.createElement('link');

  link.id = 'my-fav-to-watch-fonts';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;700&display=swap';
  document.head.appendChild(link);
};

export const unstable_settings = ROOT_SETTINGS;

const RootStack = (): ReactElement => (
  <BlankStack screenOptions={pushTransition()}>
    <BlankStack.Screen name="index" />
    <BlankStack.Screen name="(onboarding)" />
    <BlankStack.Screen name="(tabs)" />
    <BlankStack.Screen name="playlist/[id]" />
    <BlankStack.Screen name="group/[id]" />
    <BlankStack.Screen name="u/[handle]" />
    <BlankStack.Screen name="title/[id]" />
    <BlankStack.Screen name="person/[id]" />
    <BlankStack.Screen name="artist/[id]" />
    <BlankStack.Screen name="join/[code]" />
    <BlankStack.Screen name="schedule/event/[id]" />
    <BlankStack.Screen name="updates" />
    <BlankStack.Screen name="sheets/add-entry" options={sheetTransition({ snapPoints: SHEET_SNAPS.addEntry })} />
    <BlankStack.Screen name="sheets/entry/[id]" options={sheetTransition({ snapPoints: SHEET_SNAPS.entry })} />
    <BlankStack.Screen name="sheets/create-playlist" options={sheetTransition()} />
    <BlankStack.Screen name="sheets/create-group" options={sheetTransition()} />
    <BlankStack.Screen name="sheets/edit-playlist/[id]" options={sheetTransition()} />
    <BlankStack.Screen name="sheets/edit-group/[id]" options={sheetTransition()} />
    <BlankStack.Screen name="sheets/add-to-playlist/[id]" options={sheetTransition({ snapPoints: SHEET_SNAPS.addToPlaylist })} />
    <BlankStack.Screen name="sheets/pick-playlists/[itemId]" options={sheetTransition({ snapPoints: SHEET_SNAPS.pickPlaylists })} />
    <BlankStack.Screen name="sheets/title/[id]" options={sheetTransition({ snapPoints: SHEET_SNAPS.title })} />
    <BlankStack.Screen name="sheets/ask-reviews/[itemId]" options={sheetTransition({ snapPoints: SHEET_SNAPS.askReviews })} />
    <BlankStack.Screen name="sheets/schedule-watch" options={sheetTransition({ snapPoints: SHEET_SNAPS.scheduleWatch })} />
    <BlankStack.Screen name="sheets/watch-times" options={sheetTransition({ snapPoints: SHEET_SNAPS.watchTimes })} />
    <BlankStack.Screen name="sheets/join" options={sheetTransition()} />
    <BlankStack.Screen name="sheets/scan" options={sheetTransition({ snapPoints: SHEET_SNAPS.scan })} />
    <BlankStack.Screen name="sheets/invite" options={sheetTransition()} />
    <BlankStack.Screen name="sheets/notifications" options={sheetTransition({ snapPoints: SHEET_SNAPS.notifications })} />
    <BlankStack.Screen name="sheets/edit-profile" options={sheetTransition()} />
    <BlankStack.Screen name="sheets/create-account" options={sheetTransition()} />
    <BlankStack.Screen name="sheets/passkeys" options={sheetTransition()} />
    <BlankStack.Screen name="sheets/confirm" options={sheetTransition({ blocking: true })} />
    <BlankStack.Screen name="sheets/notice" options={sheetTransition()} />
    <BlankStack.Screen name="+not-found" />
  </BlankStack>
);

const RootLayout = (): ReactElement | null => {
  const [fontsLoaded] = useFonts(FONT_ASSETS);

  useEffect(loadWebFonts, []);
  useEffect(lockWebViewport, []);
  useEffect(watchAppFocus, []);
  useEffect(registerServiceWorker, []);

  if (!fontsLoaded && Platform.OS !== 'web') {
    return <View style={{ flex: 1, backgroundColor: COLORS.bg.base }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COLORS.bg.base }}>
      <SafeAreaProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: queryPersister,
            maxAge: CACHE_MAX_AGE,
            buster: CACHE_BUSTER,
            dehydrateOptions: { shouldDehydrateQuery: shouldKeepOnDevice },
          }}
          // The device copy shows at once; then everything is fetched again so it matches the server.
          onSuccess={() => queryClient.invalidateQueries()}
        >
          <AuthProvider>
            <SheetProvider>
              <StatusBar style="light" />
              <RootStack />
              <UndoToasts />
            </SheetProvider>
          </AuthProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

// Expo Router needs a default export for every route file; everything else in the app uses named exports.
export default RootLayout;
