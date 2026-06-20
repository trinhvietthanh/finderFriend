import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import i18next from 'i18next';

import { ToggleRow } from '@/src/components/Choice';
import { AppText, Avatar, Button, Card, Heavy, Muted, Subtitle, Title } from '@/src/components/ui';
import { useAcceptInvite, useInvitePreview, useRejectInvite } from '@/src/hooks';
import { colors, spacing } from '@/src/theme';

function durationLabel(minutes: number): string {
  if (minutes < 60) return i18next.t('duration.minutes', { count: minutes });
  if (minutes < 1440) return i18next.t('duration.hours', { count: Math.round(minutes / 60) });
  return i18next.t('duration.days', { count: Math.round(minutes / 1440) });
}

export default function ConfirmInviteScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { token } = useLocalSearchParams<{ token: string }>();
  const tokenStr = typeof token === 'string' ? token : '';
  const { data, isLoading, error } = useInvitePreview(tokenStr);
  const accept = useAcceptInvite();
  const reject = useRejectInvite();

  // Allow the target to trim the granted permissions before consenting.
  const [allowCurrent, setAllowCurrent] = useState(true);
  const [allowHistory, setAllowHistory] = useState(false);
  const [allowAlerts, setAllowAlerts] = useState(true);
  const [initialized, setInitialized] = useState(false);

  if (data && !initialized) {
    setAllowCurrent(data.invite.permissionCurrentLocation);
    setAllowHistory(data.invite.permissionLocationHistory);
    setAllowAlerts(data.invite.permissionAlerts);
    setInitialized(true);
  }

  const onAccept = async () => {
    await accept.mutateAsync({
      token: tokenStr,
      overrides: {
        canViewCurrentLocation: allowCurrent,
        canViewLocationHistory: allowHistory,
        canReceiveAlerts: allowAlerts,
      },
    });
    router.replace('/(app)/(tabs)');
  };

  const onReject = async () => {
    await reject.mutateAsync(tokenStr);
    router.replace('/(app)/(tabs)');
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <Muted>{t('qr.confirm.loading')}</Muted>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.center}>
        <Card style={{ gap: spacing.md }}>
          <Subtitle>{t('qr.confirm.invalidTitle')}</Subtitle>
          <Muted style={{ color: colors.danger }}>
            {error instanceof Error ? error.message : t('qr.confirm.invalidBody')}
          </Muted>
          <Button title={t('common.close')} variant="ghost" onPress={() => router.replace('/(app)/(tabs)')} />
        </Card>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={{ alignItems: 'center', gap: spacing.sm }}>
        <Avatar name={data.creator.fullName} id={data.creator.id} size={84} />
        <Title style={{ textAlign: 'center' }}>{data.creator.fullName}</Title>
        <Muted>{t('qr.confirm.wantsToFollow')}</Muted>
      </View>

      <Card style={{ gap: spacing.md }}>
        <Heavy>{t('qr.confirm.requestedPerms')}</Heavy>
        <Muted>{t('qr.confirm.optionalHint')}</Muted>
        <ToggleRow label={t('qr.common.viewCurrent')} value={allowCurrent} onValueChange={setAllowCurrent} />
        {data.invite.permissionLocationHistory ? (
          <ToggleRow label={t('qr.common.viewHistory')} value={allowHistory} onValueChange={setAllowHistory} />
        ) : null}
        <ToggleRow label={t('qr.common.receiveAlerts')} value={allowAlerts} onValueChange={setAllowAlerts} />
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <AppText>{t('qr.confirm.shareDuration', { duration: durationLabel(data.invite.shareDurationMinutes) })}</AppText>
        <AppText>
          {t('qr.confirm.precision', {
            value: data.invite.locationPrecision === 'exact' ? t('qr.common.exact') : t('qr.common.approximate'),
          })}
        </AppText>
      </Card>

      <Button title={t('qr.confirm.accept')} icon="✅" variant="success" loading={accept.isPending} onPress={onAccept} />
      <Button title={t('qr.confirm.reject')} variant="ghost" loading={reject.isPending} onPress={onReject} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  container: { padding: spacing.lg, gap: spacing.lg },
});
