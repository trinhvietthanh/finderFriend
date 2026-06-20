import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/ui';
import { colorForId, shadows } from '@/src/theme';

/** Life360-style teardrop marker: round avatar with white ring + pointer + status dot. */
export function MapAvatarPin({
  name,
  id,
  size = 56,
  color,
  statusColor,
  highlight,
}: {
  name: string;
  id?: string;
  size?: number;
  color?: string;
  statusColor?: string;
  highlight?: boolean;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const bg = color ?? colorForId(id ?? name);
  const ring = highlight ? 5 : 3;
  return (
    <View style={styles.wrapper}>
      <View style={[styles.ring, { width: size, height: size, borderRadius: size / 2, borderWidth: ring }]}>
        <LinearGradient
          colors={[bg, lighten(bg)]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.fill, { borderRadius: size / 2 }]}>
          <AppText style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.42 }}>{initial}</AppText>
        </LinearGradient>
        {statusColor ? <View style={[styles.statusDot, { backgroundColor: statusColor }]} /> : null}
      </View>
      <View style={[styles.pointer, { borderTopColor: '#fff' }]} />
    </View>
  );
}

function lighten(hex: string, amount = 0.22): string {
  const m = hex.replace('#', '');
  const num = parseInt(m.length === 3 ? m.split('').map((c) => c + c).join('') : m, 16);
  let r = (num >> 16) & 0xff;
  let g = (num >> 8) & 0xff;
  let b = num & 0xff;
  r = Math.round(r + (255 - r) * amount);
  g = Math.round(g + (255 - g) * amount);
  b = Math.round(b + (255 - b) * amount);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center' },
  ring: {
    backgroundColor: '#fff',
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.float,
  },
  fill: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  statusDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
    borderColor: '#fff',
  },
  pointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 11,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -3,
  },
});
