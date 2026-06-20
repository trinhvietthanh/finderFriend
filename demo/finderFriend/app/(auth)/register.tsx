import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Field, Muted, Subtitle } from '@/src/components/ui';
import { useAuthStore } from '@/src/store/authStore';
import { colors, spacing } from '@/src/theme';

export default function RegisterScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const register = useAuthStore((s) => s.register);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const onSubmit = async () => {
    setErrorText(null);
    if (password.length < 8) {
      setErrorText(t('auth.register.passwordTooShort'));
      return;
    }
    setLoading(true);
    try {
      await register({ fullName, email, password, phone });
      router.replace('/(app)/(tabs)');
    } catch (e) {
      setErrorText(e instanceof Error ? e.message : t('auth.register.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Subtitle>{t('auth.register.title')}</Subtitle>
        <Field
          label={t('auth.register.fullName')}
          value={fullName}
          onChangeText={setFullName}
          placeholder={t('auth.register.fullNamePlaceholder')}
        />
        <Field
          label={t('auth.register.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="email@example.com"
        />
        <Field
          label={t('auth.register.phoneOptional')}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="0900000000"
        />
        <Field
          label={t('auth.register.passwordRule')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="••••••••"
        />
        {errorText ? <Muted style={{ color: colors.danger }}>{errorText}</Muted> : null}

        <Button title={t('auth.register.submit')} onPress={onSubmit} loading={loading} />
        <Button title={t('auth.register.backToLogin')} variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg },
});
