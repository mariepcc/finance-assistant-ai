import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useMe } from '@/hooks/queries';
import { daysAgo, formatMoney, isValidIsoDate, normalizeAmount, today } from '@/lib/format';
import type { TransactionInput, TransactionType } from '@/lib/types';

import { CategoryPicker } from './CategoryPicker';
import { colors, radius, spacing } from './theme';
import { GradientButton } from './GradientButton';
import { Chip, ErrorText, Field } from './ui';

const TYPES: {
  value: TransactionType;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
}[] = [
  { value: 'expense', label: 'Wydatek', icon: 'arrow-up-circle' },
  { value: 'income', label: 'Przychód', icon: 'arrow-down-circle' },
];

interface Props {
  initial?: TransactionInput;
  submitLabel: string;
  submitting: boolean;
  serverError?: string;
  onSubmit: (input: TransactionInput) => void;
}

export function TransactionForm({
  initial,
  submitLabel,
  submitting,
  serverError,
  onSubmit,
}: Props) {
  const [type, setType] = useState<TransactionType>(initial?.type ?? 'expense');
  const [amount, setAmount] = useState(initial?.amount.replace('.', ',') ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(initial?.category_id ?? null);
  const [date, setDate] = useState(initial?.occurred_on ?? today());
  const [note, setNote] = useState(initial?.note ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [customDate, setCustomDate] = useState(false);
  const currency = useMe().data?.default_currency ?? 'PLN';

  function changeType(next: TransactionType) {
    if (next === type) return;
    setType(next);
    setCategoryId(null);
  }

  function submit() {
    const normalized = normalizeAmount(amount);
    const next: Record<string, string> = {};
    if (!normalized) next.amount = 'Podaj kwotę większą od zera, np. 4,40';
    if (!categoryId) next.category = 'Wybierz kategorię';
    if (!isValidIsoDate(date)) next.date = 'Data w formacie RRRR-MM-DD';
    setErrors(next);
    if (Object.keys(next).length > 0 || !normalized || !categoryId) return;
    onSubmit({
      type,
      amount: normalized,
      category_id: categoryId,
      occurred_on: date,
      note: note.trim() || null,
    });
  }

  const preview = normalizeAmount(amount);
  const buttonTitle =
    !initial && preview
      ? `Zapisz ${type === 'expense' ? 'wydatek' : 'przychód'} · ${formatMoney(preview, currency)}`
      : submitLabel;
  const otherDate = customDate || (date !== today() && date !== daysAgo(1));

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
    >
      <View style={styles.segment} accessibilityRole="tablist">
        {TYPES.map((t) => {
          const active = type === t.value;
          return (
            <Pressable
              key={t.value}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => changeType(t.value)}
              style={[styles.segmentItem, active && styles.segmentActive]}
            >
              <Ionicons name={t.icon} size={20} color={active ? colors.primary : colors.muted} />
              <Text style={[styles.segmentText, active && { color: colors.primary }]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Kwota</Text>
        <View style={[styles.amountRow, errors.amount && { borderColor: colors.danger }]}>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor="#CBD2DE"
            accessibilityLabel="Kwota"
            style={[
              styles.amountInput,
              { color: type === 'expense' ? colors.text : colors.income },
            ]}
          />
          <Text style={styles.currency}>{currency}</Text>
        </View>
        <ErrorText>{errors.amount}</ErrorText>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Kategoria</Text>
        <CategoryPicker
          layout="carousel"
          kind={type}
          value={categoryId}
          onChange={(picked) => setCategoryId(picked.id)}
          error={errors.category}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Data</Text>
        <View style={styles.row}>
          <Chip
            label="Dziś"
            selected={!otherDate && date === today()}
            onPress={() => {
              setCustomDate(false);
              setDate(today());
            }}
          />
          <Chip
            label="Wczoraj"
            selected={!otherDate && date === daysAgo(1)}
            onPress={() => {
              setCustomDate(false);
              setDate(daysAgo(1));
            }}
          />
          <Chip label="Inna data" selected={otherDate} onPress={() => setCustomDate(true)} />
        </View>
        {otherDate ? (
          <Field
            label="Data (RRRR-MM-DD)"
            value={date}
            onChangeText={setDate}
            placeholder="RRRR-MM-DD"
            autoCorrect={false}
            error={errors.date}
          />
        ) : null}
      </View>

      <Field
        label="Notatka"
        value={note}
        onChangeText={setNote}
        maxLength={500}
        placeholder="opcjonalnie, np. zakupy w Biedronce"
      />

      <ErrorText>{serverError}</ErrorText>
      <GradientButton title={buttonTitle} icon="checkmark" onPress={submit} loading={submitting} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.lg },
  section: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  label: { fontSize: 14, color: colors.muted, fontWeight: '500' },
  segment: { flexDirection: 'row', gap: spacing.sm },
  segmentItem: {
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
  segmentActive: { backgroundColor: '#EEF2FF', borderColor: colors.primary },
  segmentText: { fontSize: 15, fontWeight: '600', color: colors.muted },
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
  amountInput: { flex: 1, fontSize: 32, fontWeight: '700', padding: 0 },
  currency: { fontSize: 18, fontWeight: '600', color: colors.muted },
});
