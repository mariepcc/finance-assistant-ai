import { useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatMoney, normalizeAmount } from '@/lib/format';
import type { BudgetItem, BudgetSuggestion } from '@/lib/types';

import { colors, radius, spacing, status } from './theme';
import { GradientButton } from './GradientButton';
import { Chip, ErrorText } from './ui';

const FALLBACK = '#94A3B8';

interface Props {
  categories: BudgetSuggestion[];
  initialCategoryId?: string;
  initialAmount?: string;
  current?: BudgetItem;
  currency: string;
  submitLabel: string;
  submitting: boolean;
  serverError?: string;
  onSubmit: (input: { categoryId: string; amount: string }) => void;
  onDelete?: () => void;
  deleting?: boolean;
}

function roundTo50(value: number): string {
  return String(Math.max(50, Math.round(value / 50) * 50));
}

export function BudgetForm({
  categories,
  initialCategoryId,
  initialAmount,
  current,
  currency,
  submitLabel,
  submitting,
  serverError,
  onSubmit,
  onDelete,
  deleting,
}: Props) {
  const [categoryId, setCategoryId] = useState<string | null>(initialCategoryId ?? null);
  const [amount, setAmount] = useState(initialAmount?.replace('.', ',') ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const selected = categories.find((c) => c.category_id === categoryId);
  const average = selected?.average_monthly ? Number(selected.average_monthly) : null;
  const color = selected?.color ?? current?.color ?? FALLBACK;

  function submit() {
    const normalized = normalizeAmount(amount);
    const next: Record<string, string> = {};
    if (!categoryId) next.category = 'Wybierz kategorię';
    if (!normalized) next.amount = 'Podaj kwotę większą od zera, np. 1200';
    setErrors(next);
    if (!categoryId || !normalized) return;
    onSubmit({ categoryId, amount: normalized });
  }

  const used = current ? Math.min(Number(current.used_pct), 100) : 0;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
    >
      {initialCategoryId ? (
        <View style={{ gap: spacing.sm }}>
          <View style={styles.header}>
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Text style={styles.title}>{selected?.category ?? current?.category ?? 'Budżet'}</Text>
          </View>
          {current ? (
            <View style={{ gap: 6 }}>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${used}%`,
                      backgroundColor: current.status === 'exceeded' ? status.exceeded : color,
                    },
                  ]}
                />
              </View>
              <Text style={styles.muted}>
                W tym miesiącu wydano {formatMoney(current.spent, currency)} z{' '}
                {formatMoney(current.limit, currency)}
              </Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.label}>Kategoria</Text>
          <View style={styles.wrap}>
            {categories.map((c) => (
              <Chip
                key={c.category_id}
                label={c.category}
                color={c.color ?? undefined}
                selected={categoryId === c.category_id}
                onPress={() => setCategoryId(c.category_id)}
              />
            ))}
          </View>
          <ErrorText>{errors.category}</ErrorText>
        </View>
      )}

      <View style={{ gap: spacing.sm }}>
        <Text style={styles.label}>Miesięczny limit</Text>
        <View style={[styles.amountRow, errors.amount && { borderColor: colors.danger }]}>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor="#CBD2DE"
            accessibilityLabel="Miesięczny limit"
            style={styles.amountInput}
          />
          <Text style={styles.currency}>{currency}</Text>
        </View>
        <ErrorText>{errors.amount}</ErrorText>
        {average !== null && average > 0 ? (
          <Text style={styles.muted}>
            Średnio wydajesz {formatMoney(average.toFixed(2), currency)} miesięcznie.{' '}
            <Text
              accessibilityRole="button"
              style={styles.link}
              onPress={() => setAmount(roundTo50(average))}
            >
              Ustaw {formatMoney(roundTo50(average), currency)}
            </Text>
          </Text>
        ) : null}
      </View>

      <ErrorText>{serverError}</ErrorText>
      <View style={{ gap: spacing.sm }}>
        <GradientButton
          title={submitLabel}
          icon="checkmark"
          onPress={submit}
          loading={submitting}
        />
        {onDelete ? (
          <Pressable
            accessibilityRole="button"
            disabled={deleting}
            onPress={onDelete}
            style={({ pressed }) => [styles.delete, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name="trash-outline" size={16} color={colors.muted} />
            <Text style={styles.deleteText}>{deleting ? 'Usuwanie…' : 'Usuń budżet'}</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.note}>Limit obejmuje podkategorie i odnawia się co miesiąc.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 14, height: 14, borderRadius: 7 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  track: { height: 6, borderRadius: 3, backgroundColor: '#EEF0F6', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  label: { fontSize: 14, color: colors.muted, fontWeight: '500' },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  link: { color: colors.primary, fontWeight: '600' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: '700',
    color: colors.text,
    padding: 0,
  },
  currency: { fontSize: 18, fontWeight: '600', color: colors.muted },
  note: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  delete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  deleteText: { fontSize: 15, fontWeight: '600', color: colors.muted },
});
