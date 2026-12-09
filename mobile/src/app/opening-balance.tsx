import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { GradientButton } from '@/components/GradientButton';
import { colors, radius, spacing } from '@/components/theme';
import { Chip, ErrorText, Field } from '@/components/ui';
import { useClearOpeningBalance, useMe, useSetOpeningBalance } from '@/hooks/queries';
import { isoDate, isValidIsoDate, today } from '@/lib/format';

function firstOfMonth(): string {
  const now = new Date();
  return isoDate(new Date(now.getFullYear(), now.getMonth(), 1));
}

function parseBalance(input: string): string | null {
  const cleaned = input.replace(/\s/g, '').replace(',', '.').replace('−', '-');
  if (!/^-?\d{1,12}(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned).toFixed(2);
}

export default function OpeningBalanceScreen() {
  const me = useMe();
  const save = useSetOpeningBalance();
  const clear = useClearOpeningBalance();
  const current = me.data?.opening_balance ?? null;
  const currency = me.data?.default_currency ?? 'PLN';

  const [amount, setAmount] = useState(current?.replace('.', ',') ?? '');
  const [date, setDate] = useState(me.data?.opening_balance_on ?? today());
  const [customDate, setCustomDate] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const otherDate = customDate || (date !== today() && date !== firstOfMonth());

  function submit() {
    const parsed = parseBalance(amount);
    const next: Record<string, string> = {};
    if (parsed === null) next.amount = 'Podaj kwotę, np. 2500 albo -300';
    if (!isValidIsoDate(date)) next.date = 'Data w formacie RRRR-MM-DD';
    else if (date > today()) next.date = 'Data nie może być w przyszłości';
    setErrors(next);
    if (Object.keys(next).length > 0 || parsed === null) return;
    save.mutate({ amount: parsed, as_of: date }, { onSuccess: () => router.back() });
  }

  function confirmClear() {
    Alert.alert('Usunąć saldo początkowe?', 'Karta „Na koncie” przestanie liczyć stan konta.', [
      { text: 'Anuluj', style: 'cancel' },
      {
        text: 'Usuń',
        style: 'destructive',
        onPress: () => clear.mutate(undefined, { onSuccess: () => router.back() }),
      },
    ]);
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
    >
      <Text style={styles.intro}>
        Wpisz, ile masz na koncie. Od tego dnia aplikacja będzie doliczać Twoje przychody i wydatki.
      </Text>

      <View style={styles.section}>
        <Text style={styles.label}>Stan konta</Text>
        <View style={[styles.amountRow, errors.amount && { borderColor: colors.danger }]}>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="numbers-and-punctuation"
            placeholder="0,00"
            placeholderTextColor="#CBD2DE"
            accessibilityLabel="Stan konta"
            style={styles.amountInput}
          />
          <Text style={styles.currency}>{currency}</Text>
        </View>
        <ErrorText>{errors.amount}</ErrorText>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Stan na początek dnia</Text>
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
            label="1. dzień miesiąca"
            selected={!otherDate && date === firstOfMonth()}
            onPress={() => {
              setCustomDate(false);
              setDate(firstOfMonth());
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
        ) : (
          <ErrorText>{errors.date}</ErrorText>
        )}
      </View>

      <ErrorText>{save.error?.message ?? clear.error?.message}</ErrorText>
      <View style={{ gap: spacing.sm }}>
        <GradientButton
          title="Zapisz saldo"
          icon="checkmark"
          onPress={submit}
          loading={save.isPending}
        />
        {current !== null ? (
          <Pressable
            accessibilityRole="button"
            disabled={clear.isPending}
            onPress={confirmClear}
            style={({ pressed }) => [styles.delete, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name="trash-outline" size={16} color={colors.muted} />
            <Text style={styles.deleteText}>
              {clear.isPending ? 'Usuwanie…' : 'Usuń saldo początkowe'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.note}>
        Gdy stan konta rozjedzie się z bankiem, wpisz nowe saldo z dzisiejszą datą.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.lg },
  intro: { fontSize: 15, lineHeight: 21, color: colors.text },
  section: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { fontSize: 14, color: colors.muted, fontWeight: '500' },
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
  amountInput: { flex: 1, fontSize: 32, fontWeight: '700', padding: 0, color: colors.text },
  currency: { fontSize: 18, fontWeight: '600', color: colors.muted },
  delete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  deleteText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  note: { fontSize: 13, lineHeight: 18, color: colors.muted, textAlign: 'center' },
});
