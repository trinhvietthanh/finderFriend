import { Redirect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAuthStore } from '@/src/store/authStore';
import { colors } from '@/src/theme';

// Handles deep links: finderfriend://tracking-invite?token=...
export default function TrackingInviteDeepLink() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const status = useAuthStore((s) => s.status);

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (status === 'guest') {
    // Must sign in first (spec 2.4: phải đăng nhập trước khi chấp thuận).
    return <Redirect href="/(auth)/login" />;
  }

  if (!token) return <Redirect href="/(app)/(tabs)" />;
  return <Redirect href={{ pathname: '/(app)/qr/confirm', params: { token } }} />;
}
