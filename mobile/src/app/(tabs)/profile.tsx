import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { type ComponentProps, type ReactNode, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GradientButton } from '@/components/GradientButton';
import { ScreenGradient } from '@/components/ScreenGradient';
import { colors, radius, spacing } from '@/components/theme';
import { Button, ErrorText } from '@/components/ui';
import { useMe, useUpdateMe } from '@/hooks/queries';
import { formatMoney } from '@/lib/format';
import {
  disableReportNotifications,
  enableReportNotifications,
  reportNotificationsEnabled,
} from '@/lib/reportNotifications';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

type IconName = ComponentProps<typeof Ionicons>['name'];

function RowIcon({ icon }: { icon: IconName }) {
  return (
    <View style={styles.rowIcon}>
      <Ionicons name={icon} size={17} color="#475569" />
    </View>
  );
}

function Avatar({ text }: { text: string }) {
  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarText}>{text}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

function Row({
  icon,
  label,
  value,
  onPress,
  last,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && { opacity: 0.6 }]}
    >
      <RowIcon icon={icon} />
      <Text style={styles.rowLabel}>{label}</Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.muted} /> : null}
    </Pressable>
  );
}

function ReportNotificationsRow() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    reportNotificationsEnabled()
      .then((value) => active && setEnabled(value))
      .catch(() => active && setEnabled(false));
    return () => {
      active = false;
    };
  }, []);

  const toggle = async (value: boolean) => {
    setBusy(true);
    try {
      if (!value) {
        await disableReportNotifications();
        setEnabled(false);
      } else if (await enableReportNotifications()) {
        setEnabled(true);
      } else {
        Alert.alert(
          'Brak zgody na powiadomienia',
          'Włącz powiadomienia dla aplikacji w ustawieniach telefonu.',
        );
      }
    } catch (e) {
      console.warn('report notifications', e);
      Alert.alert('Nie udało się zmienić powiadomień');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.row, styles.rowBorder]}>
      <RowIcon icon="notifications-outline" />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>Powiadomienia o raportach</Text>
        <Text style={styles.rowHint}>poniedziałek i 1. dzień miesiąca, 9:00</Text>
      </View>
      <Switch
        accessibilityLabel="Powiadomienia o raportach"
        value={!!enabled}
        disabled={enabled === null || busy}
        onValueChange={(value) => void toggle(value)}
        trackColor={{ true: colors.primary }}
      />
    </View>
  );
}

function initials(name: string | null | undefined, email: string | undefined): string {
  const source = name?.trim() || email || '?';
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (name?.trim() ? (parts[1]?.[0] ?? '') : '')).toUpperCase();
}

export default function ProfileScreen() {
  const { session } = useAuth();
  const me = useMe();
  const update = useUpdateMe();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');

  const email = session?.user.email;
  const displayName = me.data?.display_name ?? null;
  const consent = me.data?.gdpr_consent_at
    ? new Date(me.data.gdpr_consent_at).toLocaleDateString('pl-PL')
    : undefined;

  const startEditing = () => {
    update.reset();
    setName(displayName ?? '');
    setEditing(true);
  };

  const save = () =>
    update.mutate({ display_name: name.trim() }, { onSuccess: () => setEditing(false) });

  const signOut = () =>
    Alert.alert('Wylogować się?', undefined, [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Wyloguj', style: 'destructive', onPress: () => void supabase.auth.signOut() },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenGradient />
      <ScrollView
        contentContainerStyle={styles.container}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Avatar text={initials(displayName, email)} />
          {editing ? (
            <View style={styles.editor}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Jak mamy się do Ciebie zwracać?"
                placeholderTextColor={colors.muted}
                maxLength={60}
                autoFocus
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={save}
              />
              <View style={styles.editorActions}>
                <View style={{ flex: 1 }}>
                  <Button title="Zapisz" onPress={save} loading={update.isPending} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title="Anuluj" variant="secondary" onPress={() => setEditing(false)} />
                </View>
              </View>
              <ErrorText>{update.error?.message}</ErrorText>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Zmień imię"
              onPress={startEditing}
              style={styles.nameRow}
            >
              <Text style={styles.name}>{displayName || 'Dodaj imię'}</Text>
              <Ionicons name="pencil" size={14} color={colors.muted} />
            </Pressable>
          )}
          {email ? <Text style={styles.email}>{email}</Text> : null}
        </View>

        <Section title="Ustawienia">
          <Row icon="cash-outline" label="Waluta domyślna" value={me.data?.default_currency} />
          <Row
            icon="shield-checkmark-outline"
            label="Zgoda na przetwarzanie danych"
            value={consent ? `od ${consent}` : undefined}
            last
          />
        </Section>

        <Section title="Finanse">
          <Row
            icon="wallet-outline"
            label="Saldo początkowe"
            value={
              me.data?.opening_balance != null
                ? formatMoney(me.data.opening_balance, me.data.default_currency)
                : 'Ustaw'
            }
            onPress={() => router.push('/opening-balance')}
          />
          <Row icon="repeat" label="Stałe płatności" onPress={() => router.push('/recurring')} />
          <Row icon="pie-chart-outline" label="Budżety" onPress={() => router.push('/budgets')} />
          <Row
            icon="document-text-outline"
            label="Raporty"
            onPress={() => router.push('/reports')}
          />
          <ReportNotificationsRow />
          <Row icon="sparkles" label="Asystent" onPress={() => router.push('/chat')} last />
        </Section>

        <Section title="O aplikacji">
          <Row
            icon="information-circle-outline"
            label="Wersja"
            value={Constants.expoConfig?.version ?? '—'}
          />
          <Row icon="hardware-chip-outline" label="Model asystenta" value="Claude Haiku" last />
        </Section>

        <GradientButton
          title="Wyloguj się"
          icon="log-out-outline"
          tone="neutral"
          onPress={signOut}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.lg * 2 },
  hero: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#3730A3',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  avatarText: { fontSize: 32, fontWeight: '700', color: colors.primaryText, letterSpacing: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { fontSize: 22, fontWeight: '700', color: colors.text },
  email: { fontSize: 14, color: colors.muted },
  editor: { alignSelf: 'stretch', gap: spacing.sm },
  editorActions: { flexDirection: 'row', gap: spacing.sm },
  input: {
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginLeft: spacing.xs,
  },
  group: {
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 13,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(30,27,75,0.1)',
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: 15, color: colors.text },
  rowValue: { fontSize: 15, color: colors.muted },
  rowHint: { fontSize: 12, color: colors.muted, marginTop: 1 },
});
