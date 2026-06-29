import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Mapbox from '@rnmapbox/maps';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TamaguiProvider } from 'tamagui';

import '@/src/i18n';
// Registers the background location task at module scope. Must run on every
// launch — including OS background relaunches to deliver a fix — so import it
// from the root entry rather than relying on a screen to mount.
import '@/src/lib/locationTask';
import { MAPBOX_ACCESS_TOKEN } from '@/src/lib/mapbox';
import { resolveRoute } from '@/src/lib/routing';
import { useAuthStore } from '@/src/store/authStore';
import { useOnboardingStore } from '@/src/store/onboardingStore';
import tamaguiConfig from '../tamagui.config';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'index',
};

SplashScreen.preventAutoHideAsync();

// Configure the Mapbox token once for every MapView in the app.
if (MAPBOX_ACCESS_TOKEN) Mapbox.setAccessToken(MAPBOX_ACCESS_TOKEN);

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 10_000, retry: 1 } },
});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });
  const initialize = useAuthStore((s) => s.initialize);
  const loadOnboarding = useOnboardingStore((s) => s.load);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    void initialize();
    void loadOnboarding();
  }, [initialize, loadOnboarding]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <AuthGate />
        </SafeAreaProvider>
      </QueryClientProvider>
    </TamaguiProvider>
  );
}

function AuthGate() {
  const status = useAuthStore((s) => s.status);
  const seen = useOnboardingStore((s) => s.seen);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (resolveRoute(status, seen) === null) return; // still resolving
    const group = segments[0]; // '(auth)' | '(onboarding)' | '(app)' | 'tracking-invite' | undefined

    if (status === 'guest') {
      // Can't be anywhere authenticated; bounce to login (except the auth flow).
      if (group !== '(auth)') router.replace('/(auth)/login');
    } else if (seen === false) {
      // Authenticated but not yet primed → run onboarding first.
      if (group !== '(onboarding)') router.replace('/(onboarding)');
    } else if (group === '(auth)' || group === '(onboarding)') {
      // Fully ready but stranded on a pre-app screen → enter the app. Other
      // groups (e.g. the tracking-invite deep link) are left alone.
      router.replace('/(app)/(tabs)');
    }
  }, [status, seen, segments, router]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="(app)" />
      <Stack.Screen name="tracking-invite" />
    </Stack>
  );
}
