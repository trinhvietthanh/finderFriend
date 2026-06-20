import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText, Muted, Row } from '@/src/components/ui';
import { colors, radius, spacing } from '@/src/theme';

/** A row with a label/description and a toggle. */
export function ToggleRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  return (
    <Row style={styles.toggleRow}>
      <View style={{ flex: 1, paddingRight: spacing.md }}>
        <AppText style={{ fontWeight: '600' }}>{label}</AppText>
        {description ? <Muted>{description}</Muted> : null}
      </View>
      <Switch value={value} onValueChange={onValueChange} />
    </Row>
  );
}

/** A horizontal set of selectable chips (single choice). */
export function ChipGroup<T extends string | number | null>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.chipGroup}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={String(opt.value)}
            onPress={() => onChange(opt.value)}
            style={[styles.chip, active && styles.chipActive]}>
            <AppText style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  toggleRow: { justifyContent: 'space-between', alignItems: 'center' },
  chipGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 14 },
  chipTextActive: { color: '#fff', fontWeight: '600' },
});
