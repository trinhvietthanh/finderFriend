import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { forgotPassword } from '@/src/api/auth';
import { Button, Field, Muted, Subtitle } from '@/src/components/ui';
import { colors, spacing } from '@/src/theme';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async () => {
    setLoading(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Subtitle>{t('auth.forgot.title')}</Subtitle>
      <Muted>{t('auth.forgot.body')}</Muted>
      <Field
        label={t('auth.login.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="email@example.com"
      />
      {sent ? (
        <Muted style={{ color: colors.success }}>{t('auth.forgot.emailSent')}</Muted>
      ) : null}
      <Button title={t('auth.forgot.submit')} onPress={onSubmit} loading={loading} />
      <Button title={t('auth.forgot.back')} variant="ghost" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg },
});
