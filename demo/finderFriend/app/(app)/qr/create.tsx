import { useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useTranslation } from 'react-i18next';

import type { CreatedInvite } from '@/src/api/invites';
import type { LocationPrecision } from '@/src/api/types';
import { ChipGroup, ToggleRow } from '@/src/components/Choice';
import { AppText, Avatar, Button, Card, Field, Muted, Subtitle } from '@/src/components/ui';
import { useCreateInvite } from '@/src/hooks';
import { useAuthStore } from '@/src/store/authStore';
import { colors, radius, shadows, spacing } from '@/src/theme';

export default function CreateQrScreen() {
  const { t } = useTranslation();
  const createInvite = useCreateInvite();
  const user = useAuthStore((s) => s.user);
  const [created, setCreated] = useState<CreatedInvite | null>(null);

  const [title, setTitle] = useState('');
  const [permCurrent, setPermCurrent] = useState(true);
  const [permHistory, setPermHistory] = useState(false);
  const [permAlerts, setPermAlerts] = useState(true);
  const [precision, setPrecision] = useState<LocationPrecision>('exact');
  const [inviteValid, setInviteValid] = useState(1440);
  const [shareDuration, setShareDuration] = useState(1440);
  const [oneTime, setOneTime] = useState(true);

  const VALID_OPTIONS = [
    { label: t('duration.minutes', { count: 15 }), value: 15 },
    { label: t('duration.hours', { count: 1 }), value: 60 },
    { label: t('duration.days', { count: 1 }), value: 1440 },
  ];
  const SHARE_OPTIONS = [
    { label: t('duration.hours', { count: 1 }), value: 60 },
    { label: t('duration.days', { count: 1 }), value: 1440 },
    { label: t('duration.days', { count: 7 }), value: 10080 },
  ];

  const onCreate = async () => {
    const result = await createInvite.mutateAsync({
      title,
      permissionCurrentLocation: permCurrent,
      permissionLocationHistory: permHistory,
      permissionAlerts: permAlerts,
      locationPrecision: precision,
      shareDurationMinutes: shareDuration,
      inviteValidMinutes: inviteValid,
      maxUses: oneTime ? 1 : 99,
    });
    setCreated(result);
  };

  if (created) {
    return (
      <View style={styles.qrContainer}>
        <View style={styles.qrCard}>
          <View style={styles.qrHeader}>
            <Avatar name={user?.fullName ?? '?'} id={user?.id} size={40} />
            <View>
              <AppText style={{ fontWeight: '800' }}>
                {user?.fullName ?? t('qr.create.inviteFallback')}
              </AppText>
              <Muted>{t('qr.create.inviteSub')}</Muted>
            </View>
          </View>
          <QRCode
            value={created.url}
            size={236}
            color="#221F3B"
            enableLinearGradient
            linearGradient={['#7B61FF', '#4F8DFD']}
          />
          <Muted style={{ textAlign: 'center' }}>
            {created.invite.title || t('qr.create.defaultTitle')}
          </Muted>
        </View>
        <Muted style={{ textAlign: 'center' }}>{t('qr.create.shareHint')}</Muted>
        <Button title={t('qr.create.shareLink')} icon="🔗" onPress={() => Share.share({ message: created.url })} />
        <Button title={t('qr.create.makeAnother')} variant="ghost" onPress={() => setCreated(null)} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Field
        label={t('qr.create.inviteName')}
        value={title}
        onChangeText={setTitle}
        placeholder={t('qr.create.inviteNamePlaceholder')}
      />

        <Card style={{ gap: spacing.md }}>
          <Subtitle>{t('qr.create.permissions')}</Subtitle>
          <ToggleRow
            label={t('qr.common.viewCurrent')}
            value={permCurrent}
            onValueChange={setPermCurrent}
          />
          <ToggleRow
            label={t('qr.common.viewHistory')}
            value={permHistory}
            onValueChange={setPermHistory}
          />
          <ToggleRow
            label={t('qr.common.receiveAlerts')}
            value={permAlerts}
            onValueChange={setPermAlerts}
          />
        </Card>

        <Card style={{ gap: spacing.md }}>
          <Subtitle>{t('qr.create.precision')}</Subtitle>
          <ChipGroup
            value={precision}
            onChange={setPrecision}
            options={[
              { label: t('qr.common.exact'), value: 'exact' as LocationPrecision },
              { label: t('qr.common.approximate'), value: 'approximate' as LocationPrecision },
            ]}
          />

          <AppText style={{ fontWeight: '600' }}>{t('qr.create.qrExpires')}</AppText>
          <ChipGroup value={inviteValid} onChange={setInviteValid} options={VALID_OPTIONS} />

          <AppText style={{ fontWeight: '600' }}>{t('qr.create.shareDuration')}</AppText>
          <ChipGroup value={shareDuration} onChange={setShareDuration} options={SHARE_OPTIONS} />

          <ToggleRow
            label={t('qr.create.oneTime')}
            description={t('qr.create.oneTimeDesc')}
            value={oneTime}
            onValueChange={setOneTime}
          />
        </Card>

      <Button
        title={t('qr.create.submit')}
        loading={createInvite.isPending}
        onPress={onCreate}
        disabled={!permCurrent && !permHistory && !permAlerts}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg },
  qrContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  qrCard: {
    backgroundColor: '#fff',
    padding: spacing.xl,
    borderRadius: 30,
    alignItems: 'center',
    gap: spacing.lg,
    ...shadows.float,
  },
  qrHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, alignSelf: 'flex-start' },
});
