import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Badge, Button, Card, Heavy, Muted, Skeleton, Title } from '@/src/components/ui';
import { useFollowing, usePlaceName, useRevokeRelationship, useUserCurrentLocation } from '@/src/hooks';
import { timeAgo } from '@/src/lib/geo';
import { colors, presenceColor, presenceEmoji, presenceLabel, spacing } from '@/src/theme';

export default function PersonDetailScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = typeof id === 'string' ? id : '';
  const { data: following, isLoading } = useFollowing();
  const person = following?.find((p) => p.user.id === userId);
  const { data: location } = useUserCurrentLocation(userId, !!person);
  const revoke = useRevokeRelationship();

  // Computed before the early return so the hook below runs unconditionally.
  const coord = location ?? person?.lastLocation;
  const { data: place } = usePlaceName(coord?.latitude, coord?.longitude);

  // Don't flash "not found" while the friends list is still loading.
  if (!person && isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.hero}>
          <Skeleton width={84} height={84} radius={42} />
          <Skeleton width={160} height={20} style={{ marginTop: spacing.md }} />
        </View>
        <Card style={{ gap: spacing.md }}>
          <Skeleton width="40%" height={14} />
          <Skeleton width="80%" height={14} />
          <Skeleton width="60%" height={14} />
        </Card>
      </View>
    );
  }

  if (!person) {
    return (
      <View style={styles.center}>
        <Muted>{t('person.notFound')}</Muted>
        <Button title={t('common.back')} variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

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

      <Card style={{ gap: spacing.md }}>
        <Heavy>{t('person.info')}</Heavy>
        {place ? <Row label={t('person.location')} value={`📍 ${place}`} /> : null}
        <Row label={t('person.updatedAt')} value={`🕘 ${timeAgo(coord?.recordedAt)}`} />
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
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
