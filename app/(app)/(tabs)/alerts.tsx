import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Badge, Button, Card, Muted, Subtitle } from '@/src/components/ui';
import { useResolveSos, useSosEvents } from '@/src/hooks';
import { timeAgo } from '@/src/lib/geo';
import { colors, spacing } from '@/src/theme';

export default function AlertsScreen() {
  const { t } = useTranslation();
  const { data: events, isLoading, refetch, isRefetching } = useSosEvents();
  const resolve = useResolveSos();

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}>

      {isLoading ? (
        <Muted>{t('common.loading')}</Muted>
      ) : events && events.length > 0 ? (
        events.map((e) => (
          <Card key={e.id} style={{ gap: spacing.sm }}>
            <View style={styles.headerRow}>
              <Subtitle>🆘 SOS · {e.user.fullName}</Subtitle>
              <Badge
                text={e.status === 'active' ? t('alerts.active') : t('alerts.resolved')}
                color={e.status === 'active' ? colors.danger : colors.success}
              />
            </View>
            <Muted>{timeAgo(e.triggeredAt)}</Muted>
            {e.message ? <Muted>“{e.message}”</Muted> : null}
            {typeof e.batteryLevel === 'number' ? <Muted>🔋 {e.batteryLevel}%</Muted> : null}
            {e.status === 'active' ? (
              <Button
                title={t('alerts.markResolved')}
                variant="secondary"
                loading={resolve.isPending}
                onPress={() => resolve.mutate(e.id)}
              />
            ) : null}
          </Card>
        ))
      ) : (
        <Card>
          <Muted>{t('alerts.empty')}</Muted>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl * 3 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
