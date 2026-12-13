import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { type ComponentProps, type ReactNode, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { ScreenGradient } from '@/components/ScreenGradient';
import { useTabBarSpace } from '@/components/tabBar';
import { colors, spacing } from '@/components/theme';
import { useMe } from '@/hooks/queries';
import { formatMoney, initials } from '@/lib/format';
import {
  disableReportNotifications,
  enableReportNotifications,
  reportNotificationsEnabled,
} from '@/lib/reportNotifications';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

type IconName = ComponentProps<typeof Ionicons>['name'];

const DANGER = '#B4234A';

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

function ReportNotificationsRow({ last }: { last?: boolean }) {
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
    <View style={[styles.row, !last && styles.rowBorder]}>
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

export default function ProfileScreen() {
  const tabSpace = useTabBarSpace();
  const { session } = useAuth();
  const me = useMe();

  const email = session?.user.email;
  const displayName = me.data?.display_name ?? null;
  const consent = me.data?.gdpr_consent_at
    ? new Date(me.data.gdpr_consent_at).toLocaleDateString('pl-PL')
    : undefined;

  const signOut = () =>
    Alert.alert('Wylogować się?', undefined, [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Wyloguj', style: 'destructive', onPress: () => void supabase.auth.signOut() },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenGradient />
      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: tabSpace + spacing.md }]}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.hero}>
          <Avatar text={initials(displayName, email)} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.name} numberOfLines={1}>
              {displayName || 'Twoje konto'}
            </Text>
            {email ? (
              <Text style={styles.email} numberOfLines={1}>
                {email}
              </Text>
            ) : null}
          </View>
        </View>

        <Section title="Preferencje">
          <Row icon="cash-outline" label="Waluta domyślna" value={me.data?.default_currency} />
          <ReportNotificationsRow last />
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
          <Row icon="sparkles" label="Asystent" onPress={() => router.push('/chat')} last />
        </Section>

        <Section title="Konto">
          <Row
            icon="person-circle-outline"
            label="Zarządzanie kontem"
            onPress={() => router.push('/account')}
            last
          />
        </Section>

        <Section title="Informacje">
          <Row
            icon="shield-checkmark-outline"
            label="Zgoda na przetwarzanie danych"
            value={consent ? `od ${consent}` : undefined}
          />
          <Row
            icon="information-circle-outline"
            label="Wersja"
            value={Constants.expoConfig?.version ?? '—'}
            last
          />
        </Section>

        <Pressable
          accessibilityRole="button"
          onPress={signOut}
          style={({ pressed }) => [styles.signOut, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="log-out-outline" size={18} color={DANGER} />
          <Text style={styles.signOutText}>Wyloguj się</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(180,35,74,0.25)',
  },
  signOutText: { fontSize: 16, fontWeight: '700', color: DANGER },
  container: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.lg * 2 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E0E7FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '800', color: '#1E1B4B', letterSpacing: 0.5 },
  name: { fontSize: 19, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  email: { fontSize: 14, color: colors.muted },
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
