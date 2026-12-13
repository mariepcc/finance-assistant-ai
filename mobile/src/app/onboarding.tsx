import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/components/theme';
import { Button, Chip, ErrorText } from '@/components/ui';
import { useAcceptConsent, useMe, useUpdateMe } from '@/hooks/queries';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

const CURRENCIES = ['PLN', 'EUR', 'USD'] as const;

export default function OnboardingScreen() {
  const me = useMe();
  const consent = useAcceptConsent();
  const update = useUpdateMe();
  const { session } = useAuth();
  const [accepted, setAccepted] = useState(false);
  const [currency, setCurrency] = useState<string>('PLN');

  const start = async () => {
    const signupName = session?.user.user_metadata?.display_name;
    if (typeof signupName === 'string' && signupName.trim() && !me.data?.display_name) {
      try {
        await update.mutateAsync({ display_name: signupName.trim() });
      } catch (e) {
        console.warn('display name', e);
      }
    }
    consent.mutate(currency);
  };

  if (me.isError) {
    return (
      <View style={styles.container}>
        <ErrorText>Nie udało się połączyć z serwerem: {me.error.message}</ErrorText>
        <Button title="Spróbuj ponownie" onPress={() => void me.refetch()} />
        <Button title="Wyloguj" variant="secondary" onPress={() => void supabase.auth.signOut()} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} contentInsetAdjustmentBehavior="automatic">
      <Text style={styles.title}>Zanim zaczniemy</Text>
      <Text style={styles.body}>
        Aplikacja przechowuje Twoje transakcje, kategorie i budżety, aby pokazywać podsumowania.
        Asystent AI otrzymuje tylko dane potrzebne do odpowiedzi na Twoje pytanie.
      </Text>
      <Chip
        label={
          accepted
            ? '✓ Wyrażam zgodę na przetwarzanie danych'
            : 'Wyrażam zgodę na przetwarzanie danych'
        }
        selected={accepted}
        onPress={() => setAccepted((v) => !v)}
      />

      <Text style={styles.section}>Waluta domyślna</Text>
      <View style={styles.row}>
        {CURRENCIES.map((c) => (
          <Chip key={c} label={c} selected={currency === c} onPress={() => setCurrency(c)} />
        ))}
      </View>

      <ErrorText>{consent.error?.message}</ErrorText>
      <Button
        title="Zaczynamy"
        disabled={!accepted}
        loading={consent.isPending || update.isPending}
        onPress={() => void start()}
      />
      <Button title="Wyloguj" variant="secondary" onPress={() => void supabase.auth.signOut()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, lineHeight: 22, color: colors.text },
  section: { fontSize: 16, fontWeight: '600', color: colors.text, marginTop: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
});
