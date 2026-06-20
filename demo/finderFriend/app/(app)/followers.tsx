import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { Follower } from '@/src/api/types';
import { AppText, Badge, Button, Card, Muted } from '@/src/components/ui';
import { useFollowers, useRevokeRelationship, useUpdateRelationship } from '@/src/hooks';
import { timeAgo } from '@/src/lib/geo';
import { colors, spacing } from '@/src/theme';

function FollowerItem({ item }: { item: Follower }) {
  const { t } = useTranslation();
  const update = useUpdateRelationship();
  const revoke = useRevokeRelationship();
  const { relationship: rel, user } = item;
  const paused = rel.status === 'paused';

  const perms = [
    rel.canViewCurrentLocation && t('followers.permCurrent'),
    rel.canViewLocationHistory && t('followers.permHistory'),
    rel.canReceiveAlerts && t('followers.permAlerts'),
  ].filter(Boolean) as string[];

  const onRevoke = () => {
    Alert.alert(t('followers.revokeTitle'), t('followers.revokeBody', { name: user.fullName }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('followers.revoke'), style: 'destructive', onPress: () => revoke.mutate(rel.id) },
    ]);
  };

  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={styles.headerRow}>
        <AppText style={{ fontSize: 16, fontWeight: '600' }}>{user.fullName}</AppText>
        <Badge
          text={paused ? t('followers.paused') : t('followers.sharing')}
          color={paused ? colors.warning : colors.success}
        />
      </View>
      <Muted>{t('followers.canView', { perms: perms.join(', ') || t('followers.noPerms') })}</Muted>
      {rel.expiresAt ? (
        <Muted>{t('followers.expiresAt', { when: timeAgo(rel.expiresAt) })}</Muted>
      ) : null}
      <View style={styles.actions}>
        <Button
          title={paused ? t('followers.resume') : t('followers.pause')}
          variant="secondary"
          style={{ flex: 1 }}
          loading={update.isPending}
          onPress={() => update.mutate({ id: rel.id, input: { status: paused ? 'active' : 'paused' } })}
        />
        <Button
          title={t('followers.revoke')}
          variant="danger"
          style={{ flex: 1 }}
          loading={revoke.isPending}
          onPress={onRevoke}
        />
      </View>
    </Card>
  );
}

export default function FollowersScreen() {
  const { t } = useTranslation();
  const { data: followers, isLoading, refetch, isRefetching } = useFollowers();

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}>
      {isLoading ? (
        <Muted>{t('common.loading')}</Muted>
      ) : followers && followers.length > 0 ? (
        followers.map((f) => <FollowerItem key={f.relationship.id} item={f} />)
      ) : (
        <Card>
          <Muted>{t('followers.empty')}</Muted>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
