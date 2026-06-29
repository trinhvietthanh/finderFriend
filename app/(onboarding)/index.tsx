import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, H1, Paragraph, Spinner, Text, XStack, YStack } from 'tamagui';

import { useLocationStore } from '@/src/store/locationStore';
import { useOnboardingStore } from '@/src/store/onboardingStore';
import { colors } from '@/src/theme';

// Welcome → Location → Background. Notifications are requested implicitly by
// usePushNotifications() once the user reaches the app, so there's no step here.
const STEPS = ['welcome', 'location', 'background'] as const;
const TOTAL = STEPS.length;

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
  const emoji = step === 0 ? '👋' : step === 1 ? '📍' : '🔓';

  const primaryLabel = denied
    ? t('onboarding.continue')
    : step === 0
      ? t('onboarding.getStarted')
      : step === 1
        ? t('onboarding.allowLocation')
        : t('onboarding.allowBackground');

  return (
    <YStack
      flex={1}
      paddingHorizontal="$4"
      justifyContent="space-between"
      paddingTop={insets.top + 16}
      paddingBottom={insets.bottom + 16}
    >
      {/* Progress dots */}
      <XStack justifyContent="center" gap="$2">
        {STEPS.map((_, i) => (
          <YStack
            key={i}
            height={8}
            width={i === step ? 22 : 8}
            borderRadius={4}
            backgroundColor={i === step ? colors.primary : colors.border}
          />
        ))}
      </XStack>

      {/* Body */}
      <YStack flex={1} alignItems="center" justifyContent="center" gap="$4">
        <Text fontSize={72} lineHeight={84}>
          {emoji}
        </Text>
        <H1 textAlign="center" size="$9">
          {t(`onboarding.${key}Title`)}
        </H1>
        <Paragraph textAlign="center" size="$5" color={colors.textMuted}>
          {t(`onboarding.${key}Body`)}
        </Paragraph>
        {denied ? (
          <Paragraph textAlign="center" size="$3" color={colors.textMuted}>
            {t('onboarding.enableLaterHint')}
          </Paragraph>
        ) : null}
      </YStack>

      {/* Actions */}
      <YStack gap="$2">
        <Button
          size="$5"
          backgroundColor={colors.primary}
          color="white"
          fontWeight="800"
          pressStyle={{ opacity: 0.85 }}
          opacity={busy ? 0.6 : 1}
          disabled={busy}
          icon={busy ? <Spinner color="white" /> : undefined}
          onPress={onPrimary}
        >
          {busy ? undefined : primaryLabel}
        </Button>
        {step > 0 && !denied ? (
          <Button
            size="$5"
            chromeless
            color={colors.primary}
            onPress={() => goTo(step === 1 ? TOTAL : step + 1)}
          >
            {t('onboarding.skip')}
          </Button>
        ) : null}
      </YStack>
    </YStack>
  );
}
