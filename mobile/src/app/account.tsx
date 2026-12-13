import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScreenGradient } from '@/components/ScreenGradient';
import { colors, spacing } from '@/components/theme';
import { api } from '@/lib/api';
import { disableReportNotifications } from '@/lib/reportNotifications';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

type IconName = ComponentProps<typeof Ionicons>['name'];

const DANGER = '#B4234A';

const REMOVED: { icon: IconName; label: string }[] = [
  { icon: 'person-remove-outline', label: 'Konto logowania i profil' },
  { icon: 'receipt-outline', label: 'Transakcje, budżety i stałe płatności' },
  { icon: 'document-text-outline', label: 'Kategorie, raporty i propozycje asystenta' },
];

export default function AccountScreen() {
  const { session } = useAuth();
  const email = session?.user.email;
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api.deleteAccount();
    } catch (e) {
      setBusy(false);
      Alert.alert(
        'Nie udało się usunąć konta',
        e instanceof Error ? e.message : 'Spróbuj ponownie za chwilę.',
      );
      return;
    }
    try {
      await disableReportNotifications();
    } catch (e) {
      console.warn('report notifications', e);
    }
    await supabase.auth.signOut({ scope: 'local' });
  };

  const confirm = () =>
    Alert.alert(
      'Usunąć konto na zawsze?',
      'Wszystkie Twoje dane zostaną trwale usunięte. Tej operacji nie można cofnąć.',
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Usuń konto', style: 'destructive', onPress: () => void remove() },
      ],
    );

  return (
    <View style={{ flex: 1 }}>
      <ScreenGradient />
      <ScrollView
        contentContainerStyle={styles.container}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Text style={styles.section}>Konto</Text>
        <View style={[styles.card, styles.accountCard]}>
          <View style={styles.accountIcon}>
            <Ionicons name="person-outline" size={24} color="#1F2937" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.caption}>Zalogowano jako</Text>
            <Text style={styles.email}>{email ?? '—'}</Text>
          </View>
        </View>

        <Text style={styles.section}>Usunięcie konta</Text>
        <View style={[styles.card, { gap: spacing.md }]}>
          <View style={{ gap: 4 }}>
            <Text style={styles.title}>Co zostanie usunięte</Text>
            <Text style={styles.body}>
              Usunięcie jest trwałe i obejmuje wszystkie dane zapisane na Twoim koncie.
            </Text>
          </View>
          {REMOVED.map((item) => (
            <View key={item.label} style={styles.item}>
              <View style={styles.itemIcon}>
                <Ionicons name={item.icon} size={18} color="#475569" />
              </View>
              <Text style={styles.itemText}>{item.label}</Text>
            </View>
          ))}
          <View style={styles.note}>
            <Ionicons name="information-circle-outline" size={20} color="#1F2937" />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.noteTitle}>Bez powiązania z Tobą</Text>
              <Text style={styles.noteText}>
                Techniczne zapisy działania asystenta mogą pozostać przez pewien czas, ale nie będą
                już powiązane z żadnym kontem w aplikacji.
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={confirm}
          style={({ pressed }) => [styles.danger, pressed && { opacity: 0.7 }]}
        >
          {busy ? (
            <ActivityIndicator color={DANGER} />
          ) : (
            <>
              <Ionicons name="trash-outline" size={18} color={DANGER} />
              <Text style={styles.dangerText}>Przejdź do usunięcia konta</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  section: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginLeft: spacing.xs,
    marginTop: spacing.md,
  },
  card: {
    padding: spacing.md,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
  },
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  accountIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: { fontSize: 13, color: colors.muted },
  email: { fontSize: 17, fontWeight: '700', color: colors.text },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  body: { fontSize: 15, color: colors.muted, lineHeight: 21 },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(224,231,255,0.6)',
  },
  noteTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  noteText: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  danger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingVertical: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(180,35,74,0.35)',
    backgroundColor: 'rgba(253,232,238,0.7)',
  },
  dangerText: { fontSize: 16, fontWeight: '700', color: DANGER },
});
