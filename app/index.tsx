import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { resolveRoute } from '@/src/lib/routing';
import { useAuthStore } from '@/src/store/authStore';
import { useOnboardingStore } from '@/src/store/onboardingStore';
import { colors } from '@/src/theme';

export default function Index() {
  const status = useAuthStore((s) => s.status);
  const seen = useOnboardingStore((s) => s.seen);

  const route = resolveRoute(status, seen);

  if (!route) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  return <Redirect href={route} />;
}
