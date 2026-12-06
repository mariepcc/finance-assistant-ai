import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, radius, spacing } from '@/components/theme';
import { Button, Centered, Chip, ErrorText } from '@/components/ui';
import { useReports } from '@/hooks/queries';
import { formatMoney, formatPct } from '@/lib/format';
import type { ReportPeriod, ReportType } from '@/lib/types';

function Change({ pct, previous }: { pct: string | null; previous: string }) {
  if (pct === null) return null;
  const value = Number(pct);
  const up = value > 0;
  return (
    <View style={styles.change}>
      {value !== 0 ? (
        <Ionicons
          name={up ? 'arrow-up' : 'arrow-down'}
          size={12}
          color={up ? colors.expense : colors.income}
        />
      ) : null}
      <Text style={styles.meta}>
        {value === 0 ? 'bez zmian' : formatPct(pct.replace('-', ''))} vs {previous}
      </Text>
    </View>
  );
}

function PeriodCard({
  item,
  type,
  currency,
  previousLabel,
}: {
  item: ReportPeriod;
  type: ReportType;
  currency: string;
  previousLabel: string;
}) {
  const balance = Number(item.balance);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/reports/[type]/[key]', params: { type, key: item.key } })
      }
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.titleRow}>
          <Text style={styles.label}>{item.label}</Text>
          {!item.closed ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>w toku</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.expense}>{formatMoney(item.expense, currency)}</Text>
        <Change pct={item.expense_change_pct} previous={previousLabel} />
      </View>
      <View style={styles.side}>
        <Text style={styles.meta}>saldo</Text>
        <Text style={[styles.balance, { color: balance < 0 ? colors.expense : colors.text }]}>
          {formatMoney(item.balance, currency)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

export default function ReportsScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  const [type, setType] = useState<ReportType>(params.type === 'week' ? 'week' : 'month');
  const reports = useReports(type);
  const items = reports.data?.type === type ? reports.data.items : [];

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.toggle}>
        <Chip label="Miesiące" selected={type === 'month'} onPress={() => setType('month')} />
        <Chip label="Tygodnie" selected={type === 'week'} onPress={() => setType('week')} />
      </View>
      {reports.isPending ? (
        <Centered>
          <ActivityIndicator />
        </Centered>
      ) : reports.isError ? (
        <Centered>
          <ErrorText>{reports.error.message}</ErrorText>
          <Button
            title="Spróbuj ponownie"
            variant="secondary"
            onPress={() => void reports.refetch()}
          />
        </Centered>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={reports.isRefetching}
              onRefresh={() => void reports.refetch()}
            />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>Raporty pojawią się po dodaniu pierwszych transakcji.</Text>
          }
          renderItem={({ item, index }) => (
            <PeriodCard
              item={item}
              type={type}
              currency={reports.data?.currency ?? 'PLN'}
              previousLabel={
                items[index + 1]?.label ?? (type === 'week' ? 'poprz. tydzień' : 'poprz. miesiąc')
              }
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  list: { padding: spacing.md, gap: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  badge: {
    backgroundColor: '#EEF2FF',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.primary },
  expense: { fontSize: 20, fontWeight: '700', color: colors.text },
  change: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  meta: { fontSize: 12, color: colors.muted },
  side: { alignItems: 'flex-end', gap: 2 },
  balance: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', color: colors.muted, marginTop: spacing.lg },
});
