import { Button, Field, Muted, Subtitle } from '@/src/components/ui';
import { Wordmark } from '@/src/components/Wordmark';
import { useAuthStore } from '@/src/store/authStore';
import { colors, spacing } from '@/src/theme';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

export default function LoginScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const onSubmit = async () => {
    setLoading(true);
    setErrorText(null);
    try {
      await login(email, password);
      router.replace('/(app)/(tabs)');
    } catch (e) {
      setErrorText(e instanceof Error ? e.message : t('auth.login.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Wordmark />
          <Muted style={styles.tagline}>{t('auth.login.tagline')}</Muted>
        </View>

        <Subtitle>{t('auth.login.title')}</Subtitle>
        <Field
          label={t('auth.login.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="email@example.com"
        />
        <Field
          label={t('auth.login.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="••••••"
        />
        {errorText ? <Muted style={{ color: colors.danger }}>{errorText}</Muted> : null}

        <Button title={t('auth.login.submit')} onPress={onSubmit} loading={loading} variant="primary" />

        <View style={styles.linksRow}>
          <Link href="/(auth)/forgot-password">
            <Muted style={{ color: colors.primary }}>{t('auth.login.forgot')}</Muted>
          </Link>
          <Link href="/(auth)/register">
            <Muted style={{ color: colors.primary }}>{t('auth.login.create')}</Muted>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg },
  header: { alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  tagline: { textAlign: 'center', paddingHorizontal: spacing.lg },
  linksRow: { flexDirection: 'row', justifyContent: 'space-between' },
});
