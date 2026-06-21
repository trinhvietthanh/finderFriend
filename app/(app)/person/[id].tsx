import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Badge, Button, Card, Heavy, Muted, Title } from '@/src/components/ui';
import { useFollowing, useRevokeRelationship, useUserCurrentLocation } from '@/src/hooks';
import { timeAgo } from '@/src/lib/geo';
import { colors, presenceColor, presenceEmoji, presenceLabel, radius, shadows, spacing } from '@/src/theme';

export default function PersonDetailScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = typeof id === 'string' ? id : '';
  const { data: following } = useFollowing();
  const person = following?.find((p) => p.user.id === userId);
  const { data: location } = useUserCurrentLocation(userId, !!person);
  const revoke = useRevokeRelationship();

  if (!person) {
    return (
      <View style={styles.center}>
        <Muted>{t('person.notFound')}</Muted>
        <Button title={t('common.back')} variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  const coord = location ?? person.lastLocation;
  const battery = coord?.batteryLevel;

  const onStop = () => {
    Alert.alert(t('person.stopTitle'), t('person.stopBody', { name: person.user.fullName }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('person.stop'),
        style: 'destructive',
        onPress: () => revoke.mutate(person.relationship.id, { onSuccess: () => router.back() }),
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <Avatar name={person.user.fullName} id={person.user.id} size={84} />
        <Title style={{ marginTop: spacing.md }}>
          {person.user.fullName} {presenceEmoji(person.presence)}
        </Title>
        <Badge text={presenceLabel(person.presence)} color={presenceColor(person.presence)} />
      </View>

      {/* Map placeholder — MapLibre will go here once dev build is ready */}
      <View style={styles.mapPlaceholder}>
        <Muted style={{ textAlign: 'center' }}>
          {coord
            ? t('person.location', { lat: coord.latitude.toFixed(4), lng: coord.longitude.toFixed(4) })
            : t('person.noLocation')}
        </Muted>
      </View>

      <Card style={{ gap: spacing.md }}>
        <Heavy>{t('person.info')}</Heavy>
        <Row label={t('person.updatedAt')} value={`📍 ${timeAgo(coord?.recordedAt)}`} />
        {typeof battery === 'number' ? (
          <Row
            label={t('person.battery')}
            value={`🔋 ${battery}%`}
            valueColor={battery <= 20 ? colors.danger : undefined}
          />
        ) : null}
        <Row
          label={t('person.precision')}
          value={
            person.relationship.locationPrecision === 'exact'
              ? t('person.exact')
              : t('person.approximate')
          }
        />
      </Card>

      <Button title={t('person.stopTracking')} variant="danger" loading={revoke.isPending} onPress={onStop} />
    </ScrollView>
  );
}

function Row({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <View style={styles.infoRow}>
      <Muted>{label}</Muted>
      <AppText style={[{ fontWeight: '800' }, valueColor ? { color: valueColor } : null]}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  container: { padding: spacing.lg, gap: spacing.lg },
  hero: { alignItems: 'center', gap: spacing.sm },
  mapPlaceholder: {
    backgroundColor: '#ECEEFB',
    borderRadius: radius.sheet,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    ...shadows.card,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
