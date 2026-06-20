import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText, Button, Card, Field, Subtitle } from '@/src/components/ui';
import { parseInviteToken } from '@/src/lib/qr';
import { Brand, colors, radius, spacing } from '@/src/theme';

const RETICLE = 248;

export default function ScanQrScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState('');
  const [torch, setTorch] = useState(false);
  const handledRef = useRef(false);

  const scanY = useSharedValue(0);
  useEffect(() => {
    scanY.value = withRepeat(
      withTiming(RETICLE - 8, { duration: 2200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [scanY]);
  const scanLineStyle = useAnimatedStyle(() => ({ transform: [{ translateY: scanY.value }] }));

  const goToConfirm = (token: string) => {
    if (handledRef.current) return;
    handledRef.current = true;
    router.replace({ pathname: '/(app)/qr/confirm', params: { token } });
  };

  const onScanned = (data: string) => {
    const token = parseInviteToken(data);
    if (token) goToConfirm(token);
  };

  const onManualSubmit = () => {
    const token = parseInviteToken(manual);
    if (token) goToConfirm(token);
  };

  if (!permission) {
    return (
      <View style={styles.darkCenter}>
        <AppText style={{ color: '#fff' }}>{t('qr.scan.checkingPermission')}</AppText>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.darkCenter}>
        <Card style={{ gap: spacing.md }}>
          <Subtitle>{t('qr.scan.needCamera')}</Subtitle>
          <AppText style={{ color: colors.textSecondary }}>{t('qr.scan.needCameraBody')}</AppText>
          <Button title={t('qr.scan.enableCamera')} onPress={requestPermission} />
          <Button title={t('common.close')} variant="ghost" onPress={() => router.back()} />
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.dark}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => onScanned(data)}
      />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <AppText style={styles.iconText}>✕</AppText>
        </Pressable>
        <Subtitle style={{ color: '#fff' }}>{t('qr.scan.title')}</Subtitle>
        <Pressable
          style={[styles.iconBtn, torch && { backgroundColor: Brand.amberTo + '55' }]}
          onPress={() => setTorch((prev) => !prev)}>
          <AppText style={styles.iconText}>⚡️</AppText>
        </Pressable>
      </View>

      {/* Reticle */}
      <View style={styles.overlay}>
        <View style={styles.reticle}>
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
          <Animated.View style={[styles.scanLine, scanLineStyle]} />
        </View>
        <AppText style={styles.hint}>{t('qr.scan.hint')}</AppText>
      </View>

      {/* Manual entry */}
      <View style={[styles.manualBox, { paddingBottom: insets.bottom + spacing.md }]}>
        <Field
          placeholder={t('qr.scan.manualPlaceholder')}
          value={manual}
          onChangeText={setManual}
          autoCapitalize="none"
        />
        <Button title={t('qr.scan.confirmCode')} variant="secondary" onPress={onManualSubmit} />
      </View>
    </View>
  );
}

const CYAN = Brand.scanCyan;

const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: '#120F26' },
  darkCenter: {
    flex: 1,
    backgroundColor: '#120F26',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  reticle: { width: RETICLE, height: RETICLE, borderRadius: 36, overflow: 'hidden' },
  corner: { position: 'absolute', width: 36, height: 36, borderColor: CYAN },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 36 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 36 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 36 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 36 },
  scanLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 3,
    borderRadius: 2,
    backgroundColor: CYAN,
    shadowColor: CYAN,
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  hint: { color: '#fff', marginTop: spacing.xl, fontWeight: '800' },
  manualBox: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: 0,
    gap: spacing.sm,
  },
});
