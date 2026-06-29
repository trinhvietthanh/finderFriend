import * as Battery from 'expo-battery';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Button, Card, Field, Muted, Subtitle, Title } from '@/src/components/ui';
import { usePlaceName, useTriggerSos } from '@/src/hooks';
import { notifySos } from '@/src/lib/notifications';
import { useAuthStore } from '@/src/store/authStore';
import { useLocationStore } from '@/src/store/locationStore';
import { colors, gradients, radius, shadows, spacing } from '@/src/theme';

export default function SosScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const current = useLocationStore((s) => s.current);
  const { data: place } = usePlaceName(current?.latitude, current?.longitude);
  const triggerSos = useTriggerSos();
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState<{ recipients: number } | null>(null);

  const onTrigger = async () => {
    let batteryLevel: number | undefined;
    try {
      const level = await Battery.getBatteryLevelAsync();
      if (level >= 0) batteryLevel = Math.round(level * 100);
    } catch {
      // battery info unavailable
    }

    const result = await triggerSos.mutateAsync({
      latitude: current?.latitude,
      longitude: current?.longitude,
      batteryLevel,
      message: message.trim() || undefined,
    });
    // The backend pushes the alert to recipients (server-side fan-out). This
    // local notification is only a confirmation for the sender.
    await notifySos(user?.fullName ?? t('sos.userFallback'), result.notifiedCount);
    setSent({ recipients: result.notifiedCount });
  };

  if (sent) {
    return (
      <View style={styles.center}>
        <Title style={{ color: colors.danger }}>{t('sos.sent')}</Title>
        <Muted style={{ textAlign: 'center' }}>
          {t('sos.sentBody', { count: sent.recipients })}
        </Muted>
        <Button title={t('common.close')} onPress={() => router.replace('/(app)/(tabs)')} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={{ gap: spacing.sm, alignItems: 'center' }}>
        <Subtitle>{t('sos.trigger')}</Subtitle>
        <Muted style={{ textAlign: 'center' }}>{t('sos.body')}</Muted>
      </Card>

      <Pressable
        onPress={onTrigger}
        disabled={triggerSos.isPending}
        style={({ pressed }) => [styles.sosButton, pressed && { opacity: 0.9 }]}>
        <LinearGradient
          colors={gradients.danger}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.sosGradient}>
          <AppText style={styles.sosText}>{triggerSos.isPending ? '...' : 'SOS'}</AppText>
        </LinearGradient>
      </Pressable>

      <Field
        label={t('sos.note')}
        value={message}
        onChangeText={setMessage}
        placeholder={t('sos.notePlaceholder')}
      />

      <Muted style={{ textAlign: 'center' }}>
        {current
          ? place
            ? `📍 ${place}`
            : t('sos.locationCurrent', {
                lat: current.latitude.toFixed(4),
                lng: current.longitude.toFixed(4),
              })
          : t('sos.locating')}
      </Muted>

      <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  container: { padding: spacing.lg, gap: spacing.lg, alignItems: 'stretch' },
  sosButton: {
    alignSelf: 'center',
    width: 200,
    height: 200,
    borderRadius: 100,
    marginVertical: spacing.lg,
    ...shadows.dangerGlow,
  },
  sosGradient: {
    width: '100%',
    height: '100%',
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosText: { color: '#fff', fontSize: 48, fontWeight: '900', letterSpacing: 2 },
});
