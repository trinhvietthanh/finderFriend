import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { AppText, Title } from '@/src/components/ui';
import { gradients } from '@/src/theme';

/** The "Quanh Đây" brand lockup: gradient squircle pin + wordmark. */
export function Wordmark({ size = 'lg' }: { size?: 'lg' | 'sm' }) {
  const box = size === 'lg' ? 64 : 40;
  return (
    <View style={styles.row}>
      <LinearGradient
        colors={gradients.brand}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.logo, { width: box, height: box, borderRadius: box * 0.34 }]}>
        <AppText style={{ fontSize: box * 0.5 }}>📍</AppText>
      </LinearGradient>
      <Title style={size === 'lg' ? styles.titleLg : styles.titleSm}>FinderFriend</Title>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { alignItems: 'center', justifyContent: 'center' },
  titleLg: { fontSize: 34 },
  titleSm: { fontSize: 22 },
});
