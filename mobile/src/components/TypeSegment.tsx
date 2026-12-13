import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { mix, shade } from '@/lib/colors';
import type { TransactionType } from '@/lib/types';

import { colors, radius, spacing, tones } from './theme';

const TYPES: {
  value: TransactionType;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
}[] = [
  { value: 'expense', label: 'Wydatek', icon: 'arrow-up-circle' },
  { value: 'income', label: 'Przychód', icon: 'arrow-down-circle' },
];

export function TypeSegment({
  value,
  onChange,
}: {
  value: TransactionType;
  onChange: (type: TransactionType) => void;
}) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {TYPES.map((t) => {
        const active = value === t.value;
        const tone = tones[t.value];
        return (
          <Pressable
            key={t.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(t.value)}
            style={[styles.item, active && { backgroundColor: mix(tone, 0.88), borderColor: tone }]}
          >
            <Ionicons name={t.icon} size={20} color={active ? tone : colors.muted} />
            <Text style={[styles.text, active && { color: shade(tone, 0.2) }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', gap: spacing.sm },
  item: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  text: { fontSize: 15, fontWeight: '600', color: colors.muted },
});
