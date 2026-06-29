import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { usePushNotifications } from '@/src/hooks/usePushNotifications';
import { useLocationStore } from '@/src/store/locationStore';
import { colors } from '@/src/theme';

export default function AppLayout() {
  const { t } = useTranslation();
  const startIfPermitted = useLocationStore((s) => s.startIfPermitted);
  const stop = useLocationStore((s) => s.stop);

  // Register FCM token + wire push handlers for the signed-in user.
  usePushNotifications();

  useEffect(() => {
    // Permissions are primed in onboarding; here we only resume tracking if
    // already granted, so already-onboarded users are never re-prompted.
    void startIfPermitted();
    return () => stop();
  }, [startIfPermitted, stop]);

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.bg },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '800', fontSize: 18 },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="qr/create" options={{ title: t('qr.create.title') }} />
      <Stack.Screen name="qr/scan" options={{ title: t('qr.scan.title') }} />
      <Stack.Screen name="qr/confirm" options={{ title: t('qr.confirm.title'), presentation: 'modal' }} />
      <Stack.Screen name="person/[id]" options={{ title: t('person.title') }} />
      <Stack.Screen name="followers" options={{ title: t('followers.title') }} />
      <Stack.Screen name="sos" options={{ title: t('sos.title'), presentation: 'modal' }} />
    </Stack>
  );
}
