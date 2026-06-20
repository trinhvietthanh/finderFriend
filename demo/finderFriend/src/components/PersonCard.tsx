import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { FollowedPerson } from '@/src/api/types';
import { AppText, Avatar, Muted } from '@/src/components/ui';
import { timeAgo } from '@/src/lib/geo';
import { colors, presenceColor, presenceEmoji, radius, shadows, spacing } from '@/src/theme';

export function PersonCard({ person, onPress }: { person: FollowedPerson; onPress?: () => void }) {
  const { t } = useTranslation();
  const { user, lastLocation, presence, relationship } = person;
  const battery = lastLocation?.batteryLevel;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}>
      <View>
        <Avatar name={user.fullName} id={user.id} size={48} />
        <View style={[styles.statusDot, { backgroundColor: presenceColor(presence) }]} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.nameRow}>
          <AppText style={styles.name}>{user.fullName}</AppText>
          <AppText style={{ fontSize: 14 }}>{presenceEmoji(presence)}</AppText>
        </View>
        <Muted style={styles.secondary}>
          {relationship.status === 'paused'
            ? t('personCard.paused')
            : t('personCard.updated', { when: timeAgo(lastLocation?.recordedAt) })}
        </Muted>
      </View>
      {typeof battery === 'number' ? (
        <AppText style={styles.battery}>🔋 {battery}%</AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.card,
    paddingVertical: 12,
    paddingHorizontal: 13,
    ...shadows.card,
  },
  statusDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: '#fff',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 16, fontWeight: '800', color: colors.text },
  secondary: { color: colors.textMuted, fontWeight: '700' },
  battery: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
});
