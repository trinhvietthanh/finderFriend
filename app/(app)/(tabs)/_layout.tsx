import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { colors } from '@/src/theme';

// No bottom tab bar. The home screen (index) IS the map — it's the landing
// after login. Cảnh báo / Hồ sơ open as pushed screens with a back button,
// reached from the home header (bell + avatar).
export default function HomeStackLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '800', fontSize: 18 },
        contentStyle: { backgroundColor: colors.bg },
      }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="alerts" options={{ title: t('alerts.title') }} />
      <Stack.Screen name="me" options={{ title: t('profile.title') }} />
    </Stack>
  );
}
