import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { XStack, YStack } from 'tamagui';

import { Button, Muted, Title } from '@/src/components/ui';
import { useLocationStore } from '@/src/store/locationStore';
import { useOnboardingStore } from '@/src/store/onboardingStore';
import { Brand, colors, gradients, shadows, spacing } from '@/src/theme';

// Welcome → Location → Background. Notifications are requested implicitly by
// usePushNotifications() once the user reaches the app, so there's no step here.
const STEPS = ['welcome', 'location', 'background'] as const;
const TOTAL = STEPS.length;

const STEP_EMOJI = ['👋', '📍', '🔓'] as const;

const HERO = 168;
const HERO_RADIUS = Math.round(HERO * 0.32);

export default function OnboardingScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const requestAndStart = useLocationStore((s) => s.requestAndStart);
  const requestBackground = useLocationStore((s) => s.requestBackground);
  const markSeen = useOnboardingStore((s) => s.markSeen);

  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  // True once a permission request on the current step came back denied — we
  // then relabel the button to "Continue" and show the enable-later hint
  // instead of trapping the user.
  const [denied, setDenied] = useState(false);

  // Entrance — re-fires on every step change: fade in, rise, settle.
  const enter = useSharedValue(0);
  useEffect(() => {
    enter.value = 0;
    enter.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) });
  }, [step, enter]);

  // Breathing halo behind the hero — one infinite loop for the screen's life.
  const halo = useSharedValue(0);
  useEffect(() => {
    halo.value = withRepeat(
      withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [halo]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + 0.16 * halo.value }],
    opacity: 0.42 - 0.34 * halo.value,
  }));

  const contentStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: 22 * (1 - enter.value) }, { scale: 0.96 + 0.04 * enter.value }],
  }));

  const finish = async () => {
    await markSeen();
    router.replace('/(app)/(tabs)');
  };

  const goTo = (next: number) => {
    setDenied(false);
    if (next >= TOTAL) {
      void finish();
    } else {
      setStep(next);
    }
  };

  const onPrimary = async () => {
    if (busy) return;

    // Welcome — no permission, just advance.
    if (step === 0) return goTo(1);

    // After a denial we showed "Continue"; pressing it just advances.
    if (denied) {
      // Foreground denied → skip the background step entirely.
      return goTo(step === 1 ? TOTAL : step + 1);
    }

    setBusy(true);
    if (step === 1) {
      await requestAndStart();
      const granted = useLocationStore.getState().permission === 'granted';
      setBusy(false);
      if (granted) goTo(2);
      else setDenied(true); // stay, offer Continue (skips background)
    } else {
      // Background step — a denial here is fine; either way we're done.
      const on = await requestBackground();
      setBusy(false);
      if (on) void finish();
      else setDenied(true);
    }
  };

  const key = STEPS[step];
  const emoji = STEP_EMOJI[step];

  const primaryLabel = denied
    ? t('onboarding.continue')
    : step === 0
      ? t('onboarding.getStarted')
      : step === 1
        ? t('onboarding.allowLocation')
        : t('onboarding.allowBackground');

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#FFFFFF', colors.bg]} style={StyleSheet.absoluteFill} />

      <YStack
        flex={1}
        paddingHorizontal="$4"
        justifyContent="space-between"
        paddingTop={insets.top + 16}
        paddingBottom={insets.bottom + 16}
      >
        {/* Progress */}
        <YStack alignItems="center" gap="$2">
          <Muted style={styles.stepOf}>
            {t('onboarding.stepOf', { current: step + 1, total: TOTAL })}
          </Muted>
          <XStack gap={8} alignItems="center">
            {STEPS.map((_, i) =>
              i === step ? (
                <LinearGradient
                  key={i}
                  colors={gradients.brand}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.dotActive}
                />
              ) : (
                <View key={i} style={styles.dot} />
              )
            )}
          </XStack>
        </YStack>

        {/* Hero + copy */}
        <YStack flex={1} alignItems="center" justifyContent="center" gap="$5">
          <Animated.View style={[styles.content, contentStyle]}>
            <YStack alignItems="center" gap="$6">
              <View style={styles.heroWrap}>
                <Animated.View style={[styles.halo, haloStyle]} />
                <LinearGradient
                  colors={gradients.brand}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.hero, shadows.brandGlow]}
                >
                  <Text style={styles.emoji}>{emoji}</Text>
                </LinearGradient>
              </View>

              <YStack alignItems="center" gap="$3" paddingHorizontal="$2">
                <Title textAlign="center" style={styles.title}>
                  {t(`onboarding.${key}Title`)}
                </Title>
                <Muted textAlign="center" style={styles.body}>
                  {t(`onboarding.${key}Body`)}
                </Muted>
              </YStack>
            </YStack>
          </Animated.View>

          {denied ? (
            <View style={styles.hint}>
              <Muted style={styles.hintText} textAlign="center">
                {t('onboarding.enableLaterHint')}
              </Muted>
            </View>
          ) : null}
        </YStack>

        {/* Actions */}
        <YStack gap="$2">
          <Button title={primaryLabel} variant="primary" loading={busy} onPress={onPrimary} />
          {step > 0 && !denied ? (
            <Button
              title={t('onboarding.skip')}
              variant="ghost"
              onPress={() => goTo(step === 1 ? TOTAL : step + 1)}
            />
          ) : null}
        </YStack>
      </YStack>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  stepOf: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5, color: colors.textMuted },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { width: 26, height: 8, borderRadius: 4 },
  content: { alignItems: 'center' },
  heroWrap: { width: HERO, height: HERO, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: HERO,
    height: HERO,
    borderRadius: HERO / 2,
    backgroundColor: Brand.violet,
  },
  hero: {
    width: HERO,
    height: HERO,
    borderRadius: HERO_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 84 },
  title: { fontSize: 30, lineHeight: 34 },
  body: { paddingHorizontal: spacing.md, fontSize: 15, lineHeight: 21 },
  hint: {
    marginTop: spacing.sm,
    backgroundColor: colors.infoTint,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 14,
  },
  hintText: { color: colors.textSecondary },
});
