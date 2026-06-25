import type { FollowedPerson } from '@/src/api/types';
import Mapbox from '@rnmapbox/maps';
import { MapAvatarPin } from '@/src/components/MapAvatarPin';
import { AppText, Muted } from '@/src/components/ui';
import { useFollowing } from '@/src/hooks';
import { DEFAULT_CENTER, HAS_MAPBOX_TOKEN, MAP_STYLE } from '@/src/lib/mapbox';
import { timeAgo } from '@/src/lib/geo';
import { useLocationStore } from '@/src/store/locationStore';
import { Brand, colorForId, colors, presenceColor, shadows, spacing } from '@/src/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Dimensions, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from 'tamagui';


const SCREEN_H = Dimensions.get('window').height;
const SHEET_H = Math.max(320, Math.round(SCREEN_H * 0.44));

// Marker positions for the no-token faux map.
const FAUX_SLOTS = [
  { top: '15%', left: '12%' },
  { top: '20%', right: '14%' },
  { top: '40%', left: '18%' },
  { top: '43%', right: '16%' },
] as const;

function RoundAvatar({ name, id, size = 44 }: { name: string; id?: string; size?: number }) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const bg = colorForId(id ?? name);
  return (
    <LinearGradient
      colors={[bg, '#fff0']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
      <AppText style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.42 }}>{initial}</AppText>
    </LinearGradient>
  );
}

function FriendRow({ person, onPress }: { person: FollowedPerson; onPress: () => void }) {
  const { t } = useTranslation();
  const { user, lastLocation, presence } = person;
  const battery = lastLocation?.batteryLevel;
  const batteryColor = battery == null ? colors.offline : battery <= 20 ? '#FF5E3A' : battery <= 50 ? Brand.warnDot : Brand.onlineDot;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.9 }]}>
      <View>
        <RoundAvatar name={user.fullName} id={user.id} size={46} />
        {battery != null ? (
          <View style={[styles.batteryChip, { backgroundColor: batteryColor }]}>
            <AppText style={styles.batteryText}>{battery}</AppText>
          </View>
        ) : (
          <View style={[styles.statusDot, { backgroundColor: presenceColor(presence) }]} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <AppText style={styles.rowName}>{user.fullName}</AppText>
        <Muted style={styles.rowSub}>
          {t('home.nearbyNow')} · {presence === 'online' ? t('presence.online') : timeAgo(lastLocation?.recordedAt)}
        </Muted>
      </View>
      <AppText style={styles.chevron}>›</AppText>
    </Pressable>
  );
}

export default function HomeMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { data: following } = useFollowing();
  const { requestAndStart: requestLocation, current } = useLocationStore();
  const cameraRef = useRef<Mapbox.Camera>(null);

  const list = following ?? [];

  // Only friends with a usable location get a pin on the map.
  const markers = useMemo(
    () =>
      list
        .filter((p) => p.lastLocation && typeof p.lastLocation.latitude === 'number')
        .map((p) => ({
          id: p.user.id,
          name: p.user.fullName,
          presence: p.presence,
          coordinate: [p.lastLocation!.longitude, p.lastLocation!.latitude] as [number, number],
        })),
    [list],
  );

  // The camera targets the user when known, otherwise a sensible default.
  const focusCoordinate: [number, number] = current
    ? [current.longitude, current.latitude]
    : DEFAULT_CENTER;

  const handleRecenter = useCallback(async () => {
    // Make sure we have permission + a live position, then fly the camera to it.
    await requestLocation();
    const pos = useLocationStore.getState().current;
    if (pos) cameraRef.current?.flyTo([pos.longitude, pos.latitude], 800);
  }, [requestLocation]);

  // Auto-centre on the device's location the first time we get a fix, so the
  // user appears on the map without having to tap the recenter button.
  const didAutoCenter = useRef(false);
  useEffect(() => {
    if (current && !didAutoCenter.current) {
      didAutoCenter.current = true;
      cameraRef.current?.setCamera({
        centerCoordinate: [current.longitude, current.latitude],
        zoomLevel: 15,
        animationDuration: 700,
      });
    }
  }, [current]);

  return (
    <View style={styles.root}>
      {/* Base map layer */}
      {HAS_MAPBOX_TOKEN ? (
        <Mapbox.MapView
          style={StyleSheet.absoluteFill}
          styleURL={MAP_STYLE}
          logoEnabled={false}
          pitchEnabled={false}
          rotateEnabled={false}
          compassEnabled={false}
          attributionPosition={{ bottom: SHEET_H + spacing.lg, right: spacing.lg }}>
          <Mapbox.Camera
            ref={cameraRef}
            defaultSettings={{
              centerCoordinate: focusCoordinate,
              zoomLevel: 13,
            }}
            animationMode="flyTo"
            animationDuration={600}
          />

          {/* Self location */}
          {current ? (
            <Mapbox.MarkerView coordinate={[current.longitude, current.latitude]} anchor={{ x: 0.5, y: 1 }}>
              <MapAvatarPin name={t('home.me')} id="me" size={48} statusColor={Brand.onlineDot} highlight />
            </Mapbox.MarkerView>
          ) : null}

          {/* Followed friends */}
          {markers.map((m) => (
            <Mapbox.MarkerView key={m.id} coordinate={m.coordinate} anchor={{ x: 0.5, y: 1 }}>
              <MapAvatarPin
                name={m.name}
                id={m.id}
                size={46}
                statusColor={presenceColor(m.presence)}
              />
            </Mapbox.MarkerView>
          ))}
        </Mapbox.MapView>
      ) : (
        // No Mapbox token yet → stylized faux map so the screen isn't blank.
        <View style={styles.mapPlaceholder}>
          <View style={styles.fauxWater} />
          <View style={styles.fauxPark} />
          <View style={styles.fauxRoadH} />
          <View style={styles.fauxRoadV} />

          <View style={styles.youWrap} pointerEvents="none">
            <MapAvatarPin name={t('home.me')} id="me" color={Brand.violet} size={72} highlight />
          </View>

          {markers.slice(0, 4).map((m, i) => (
            <Pressable
              key={m.id}
              onPress={() => router.push(`/(app)/person/${m.id}`)}
              style={[styles.fauxPin, FAUX_SLOTS[i]]}>
              <MapAvatarPin name={m.name} id={m.id} statusColor={presenceColor(m.presence)} />
            </Pressable>
          ))}

          <View style={[styles.tokenHint, { bottom: SHEET_H + spacing.lg }]}>
            <Muted style={{ textAlign: 'center' }}>{t('home.mapTokenHint')}</Muted>
          </View>
        </View>
      )}

      {/* Left floating controls */}
      <View style={[styles.leftCol, { top: insets.top + spacing.sm }]}>
        <Button onPress={() => router.push('/(app)/(tabs)/me')}>
          <AppText style={styles.floatIcon}>☰</AppText>
        </Button>
        <Button onPress={() => router.push('/(app)/qr/create')}>
          <AppText style={styles.floatIcon}>⬆️</AppText>
        </Button>
        <Button onPress={() => router.push('/(app)/sos')} style={styles.sosBtn}>
          <AppText style={styles.sosText}>SOS</AppText>
        </Button>
      </View>

      {/* Right floating controls */}
      <View style={[styles.rightCol, { top: insets.top + spacing.sm }]}>
        <Button onPress={() => router.push('/(app)/(tabs)/alerts')}>
          <AppText style={styles.floatIcon}>🔔</AppText>
        </Button>
        <Button onPress={() => router.push('/(app)/qr/scan')}>
          <AppText style={styles.floatIcon}>📷</AppText>
        </Button>
      </View>

      {/* Recenter / enable location */}
      <Button onPress={() => void handleRecenter()} style={[styles.recenter, { bottom: SHEET_H + spacing.lg }]}>
        <AppText style={styles.floatIcon}>📍</AppText>
      </Button>

      {/* Friends bottom sheet */}
      <View style={[styles.sheet, { height: SHEET_H }]}>
        <View style={styles.handle} />
        <View style={styles.sheetHeader}>
          <AppText style={styles.sheetTitle}>{t('home.friends')}</AppText>
          <Pressable onPress={() => router.push('/(app)/qr/create')} hitSlop={8}>
            <AppText style={styles.plus}>＋</AppText>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.lg }}>
          {list.length > 0 ? (
            list.map((p) => (
              <FriendRow key={p.relationship.id} person={p} onPress={() => router.push(`/(app)/person/${p.user.id}`)} />
            ))
          ) : (
            <View style={styles.empty}>
              <AppText style={{ fontWeight: '800' }}>{t('home.empty')}</AppText>
              <Muted style={{ marginTop: 4 }}>{t('home.emptyHint')}</Muted>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ECEEFB' },

  mapPlaceholder: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#ECEEFB' },
  fauxWater: {
    position: 'absolute', left: -60, bottom: SHEET_H - 40, width: 240, height: 240,
    borderRadius: 120, backgroundColor: '#C3DEFB', opacity: 0.8,
  },
  fauxPark: {
    position: 'absolute', right: -40, top: '24%', width: 200, height: 160,
    borderRadius: 80, backgroundColor: '#D2F1DD', opacity: 0.8,
  },
  fauxRoadH: { position: 'absolute', left: 0, right: 0, top: '30%', height: 8, backgroundColor: '#fff' },
  fauxRoadV: { position: 'absolute', top: 0, bottom: 0, left: '46%', width: 8, backgroundColor: '#fff' },
  youWrap: { position: 'absolute', left: 0, right: 0, top: '24%', alignItems: 'center' },
  fauxPin: { position: 'absolute' },
  tokenHint: {
    position: 'absolute', left: spacing.lg, right: spacing.lg,
    backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 14, padding: spacing.md,
  },

  leftCol: { position: 'absolute', left: spacing.lg, gap: spacing.md },
  rightCol: { position: 'absolute', right: spacing.lg, gap: spacing.md },
  recenter: { position: 'absolute', right: spacing.lg },
  floatBtn: {
    width: 48, height: 48, borderRadius: 16,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
    ...shadows.float,
  },
  floatIcon: { fontSize: 20 },
  sosBtn: {},
  sosText: { color: '#FF3B30', fontWeight: '900', fontSize: 14, letterSpacing: 0.5 },

  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: spacing.lg, paddingTop: spacing.sm,
    shadowColor: '#221F3B', shadowOpacity: 0.12, shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 }, elevation: 12,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#E2E1F0', marginBottom: spacing.sm },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm },
  sheetTitle: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  plus: { fontSize: 28, color: colors.primary, fontWeight: '800' },

  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  rowName: { fontSize: 16, fontWeight: '800', color: colors.text },
  rowSub: { color: colors.textMuted, fontWeight: '700', marginTop: 1 },
  chevron: { fontSize: 24, color: colors.textMuted, fontWeight: '700' },
  statusDot: {
    position: 'absolute', right: -1, bottom: -1,
    width: 14, height: 14, borderRadius: 7,
    borderWidth: 2.5, borderColor: '#fff',
  },
  batteryChip: {
    position: 'absolute', bottom: -4, alignSelf: 'center',
    minWidth: 22, paddingHorizontal: 4, height: 16, borderRadius: 8,
    borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center',
  },
  batteryText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  empty: { paddingVertical: spacing.xl, alignItems: 'center' },
});
