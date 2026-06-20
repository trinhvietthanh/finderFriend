import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { LocationPrecision } from '@/src/api/types';
import { ChipGroup } from '@/src/components/Choice';
import { Avatar, Button, Card, Field, Heavy, Muted, Row, Subtitle } from '@/src/components/ui';
import { useMe, usePrivacy, useUpdateMe, useUpdatePrivacy } from '@/src/hooks';
import { useLangStore, type LangOverride } from '@/src/store/langStore';
import { useAuthStore } from '@/src/store/authStore';
import { colors, spacing } from '@/src/theme';

export default function MeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const logout = useAuthStore((s) => s.logout);
  const { data: me } = useMe();
  const { data: privacy } = usePrivacy();
  const updateMe = useUpdateMe();
  const updatePrivacy = useUpdatePrivacy();
  const langOverride = useLangStore((s) => s.override);
  const setLangOverride = useLangStore((s) => s.setOverride);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (me) {
      setFullName(me.fullName);
      setPhone(me.phone ?? '');
    }
  }, [me]);

  const precision: LocationPrecision = privacy?.locationPrecision ?? 'exact';

  const langValue: LangOverride = langOverride; // null = system
  const langOptions = [
    { label: t('profile.system'), value: null as LangOverride },
    { label: t('profile.vietnamese'), value: 'vi' as LangOverride },
    { label: t('profile.english'), value: 'en' as LangOverride },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Avatar name={me?.fullName ?? '?'} id={me?.id} size={100} />
        <Subtitle>{me?.fullName}</Subtitle>
        <Muted>{me?.email}</Muted>
      </View>

      <Card style={{ gap: spacing.md }}>
        <Heavy>{t('profile.personalInfo')}</Heavy>
        <Field label={t('profile.fullName')} value={fullName} onChangeText={setFullName} />
        <Field
          label={t('profile.phone')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <Button
          title={t('common.save')}
          loading={updateMe.isPending}
          onPress={() => updateMe.mutate({ fullName, phone })}
        />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Heavy>{t('profile.locationSettings')}</Heavy>
        <Row style={styles.settingRow}>
          <Muted style={styles.settingLabel}>{t('profile.allowSharing')}</Muted>
          <Switch
            value={privacy?.allowLocationSharing ?? true}
            onValueChange={(v) => updatePrivacy.mutate({ allowLocationSharing: v })}
          />
        </Row>
        <Row style={styles.settingRow}>
          <Muted style={styles.settingLabel}>{t('profile.allowHistory')}</Muted>
          <Switch
            value={privacy?.allowLocationHistory ?? true}
            onValueChange={(v) => updatePrivacy.mutate({ allowLocationHistory: v })}
          />
        </Row>
        <View style={{ gap: spacing.xs }}>
          <Muted style={styles.settingLabel}>{t('profile.precision')}</Muted>
          <Row style={{ gap: spacing.sm }}>
            <Button
              title={t('profile.precisionExact')}
              variant={precision === 'exact' ? 'primary' : 'secondary'}
              style={{ flex: 1 }}
              onPress={() => updatePrivacy.mutate({ locationPrecision: 'exact' })}
            />
            <Button
              title={t('profile.precisionApproximate')}
              variant={precision === 'approximate' ? 'primary' : 'secondary'}
              style={{ flex: 1 }}
              onPress={() => updatePrivacy.mutate({ locationPrecision: 'approximate' })}
            />
          </Row>
        </View>
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Heavy>{t('profile.languageCardTitle')}</Heavy>
        <ChipGroup
          options={langOptions}
          value={langValue}
          onChange={(v) => void setLangOverride(v)}
        />
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Button
          title={t('profile.whoFollowsMe')}
          variant="ghost"
          onPress={() => router.push('/(app)/followers')}
        />
        <Button title={t('profile.logout')} variant="danger" onPress={logout} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl * 3 },
  header: { alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm },
  settingRow: { justifyContent: 'space-between' },
  settingLabel: { fontSize: 15, color: colors.text, fontWeight: '700' },
});
