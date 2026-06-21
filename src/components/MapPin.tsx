import { StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/ui';
import { colorForId, colors, shadows } from '@/src/theme';

/** A Zenly-style bubble marker: squircle avatar + name pill below. */
export function MapPin({
  name,
  id,
  color,
  emoji,
}: {
  name: string;
  id?: string;
  color?: string;
  emoji?: string;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const bg = color ?? colorForId(id ?? name);
  return (
    <View style={styles.wrapper}>
      <View style={[styles.bubble, { backgroundColor: bg }]}>
        <AppText style={styles.initial}>{initial}</AppText>
        {emoji ? (
          <View style={styles.badge}>
            <AppText style={{ fontSize: 13 }}>{emoji}</AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.pill}>
        <AppText style={styles.pillText} numberOfLines={1}>
          {name}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center' },
  bubble: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    ...shadows.float,
  },
  initial: { color: '#fff', fontWeight: '900', fontSize: 18 },
  badge: {
    position: 'absolute',
    top: -9,
    right: -7,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  pill: {
    marginTop: 6,
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
    maxWidth: 100,
    ...shadows.card,
  },
  pillText: { color: colors.text, fontWeight: '900', fontSize: 11.5 },
});
