import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import {
  Animated,
  DimensionValue,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  View,
  ViewProps,
} from 'react-native';
import { Spinner, Button as TamaguiButton, YStack } from 'tamagui';

import { colorForId, colors, gradients, radius, shadows, spacing } from '@/src/theme';

/** A gently pulsing placeholder block for loading states. */
export function Skeleton({
  width,
  height = 12,
  radius: r = 8,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: ViewProps['style'];
}) {
  const opacity = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.View
      style={[{ width: width ?? '100%', height, borderRadius: r, backgroundColor: colors.border, opacity }, style]}
    />
  );
}

export function AppText({ style, ...props }: TextProps) {
  return <Text style={[styles.text, style]} {...props} />;
}

/** Rounded display heading (screen/hero/card titles). */
export function Title({ style, ...props }: TextProps) {
  return <Text style={[styles.title, style]} {...props} />;
}

export function Subtitle({ style, ...props }: TextProps) {
  return <Text style={[styles.subtitle, style]} {...props} />;
}

export function Muted({ style, ...props }: TextProps) {
  return <Text style={[styles.muted, style]} {...props} />;
}

/** Tiny uppercase section label, heavy weight. */
export function Heavy({ style, ...props }: TextProps) {
  return <Text style={[styles.heavy, style]} {...props} />;
}

export function Card({ style, ...props }: ViewProps) {
  return <View style={[styles.card, style]} {...props} />;
}

type ButtonVariant = 'primary' | 'success' | 'danger' | 'secondary' | 'ghost';

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: string;
  style?: ViewProps['style'];
}

const GRADIENT_MAP = {
  primary: gradients.brand,
  success: gradients.success,
  danger: gradients.danger,
} as const;

const GLOW_MAP = {
  primary: shadows.brandGlow,
  success: shadows.successGlow,
  danger: shadows.dangerGlow,
} as const;

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  icon,
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const label = icon ? `${icon}  ${title}` : title;

  // ghost — Tamagui chromeless button
  if (variant === 'ghost') {
    return (
      <TamaguiButton
        chromeless
        size="$5"
        onPress={onPress}
        disabled={isDisabled}
        color={colors.primary}
        opacity={isDisabled ? 0.5 : 1}
        icon={loading ? <Spinner size="small" color={colors.primary} /> : undefined}
      >
        {!loading && label}
      </TamaguiButton>
    );
  }

  // secondary — Tamagui button with solid tint background
  if (variant === 'secondary') {
    return (
      <TamaguiButton
        size="$5"
        onPress={onPress}
        disabled={isDisabled}
        backgroundColor={colors.infoTint}
        color={colors.primary}
        borderWidth={0}
        pressStyle={{ opacity: 0.85 }}
        opacity={isDisabled ? 0.5 : 1}
        icon={loading ? <Spinner size="small" color={colors.primary} /> : undefined}
      >
        {!loading && label}
      </TamaguiButton>
    );
  }

  // primary / success / danger — LinearGradient with Tamagui Spinner
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.buttonWrap,
        GLOW_MAP[variant],
        { opacity: isDisabled ? 0.5 : pressed ? 0.9 : 1 },
        style,
      ]}
    >
      <LinearGradient
        colors={GRADIENT_MAP[variant] as readonly [string, string, ...string[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.button}
      >
        {loading ? (
          <Spinner color="white" />
        ) : (
          <Text style={[styles.buttonText, { color: '#fff' }]}>{label}</Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label?: string;
}

export function Field({ label, style, ...props }: FieldProps) {
  return (
    <YStack gap="$1">
      {label ? <Heavy>{label}</Heavy> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[styles.input, style]}
        {...props}
      />
    </YStack>
  );
}

export function Badge({ text, color }: { text: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '22' }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

export function Row({ style, ...props }: ViewProps) {
  return <View style={[styles.row, style]} {...props} />;
}

/** Squircle avatar with the user's initial, coloured deterministically. */
export function Avatar({
  name,
  id,
  size = 48,
  color,
}: {
  name: string;
  id?: string;
  size?: number;
  color?: string;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const bg = color ?? colorForId(id ?? name);
  const r = Math.max(14, Math.round(size * 0.34));
  return (
    <LinearGradient
      colors={[bg, lighten(bg)]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: r, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.4 }}>{initial}</Text>
    </LinearGradient>
  );
}

/** Lighten a hex colour for the avatar gradient end. */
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
  text: { color: colors.text, fontSize: 15, fontWeight: '600' },
  title: { color: colors.text, fontSize: 27, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { color: colors.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.2 },
  muted: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  heavy: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: spacing.lg,
    ...shadows.card,
  },
  buttonWrap: { borderRadius: radius.button },
  button: {
    minHeight: 52,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
  },

  buttonText: { fontSize: 16, fontWeight: '800' },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    ...shadows.card,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeText: { fontSize: 12, fontWeight: '900' },
  row: { flexDirection: 'row', alignItems: 'center' },
});
