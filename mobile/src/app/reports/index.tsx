import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScreenGradient } from '@/components/ScreenGradient';
import { colors, spacing } from '@/components/theme';
import { Button, ErrorText } from '@/components/ui';
import { useReports } from '@/hooks/queries';
import { MONTHS_SHORT } from '@/lib/format';
import type { ReportPeriod, ReportType } from '@/lib/types';

const TYPES: { value: ReportType; label: string }[] = [
  { value: 'month', label: 'Miesiące' },
  { value: 'week', label: 'Tygodnie' },
];

function badgeOf(item: ReportPeriod, type: ReportType) {
  if (type === 'week') return { top: 'TYDZ', main: String(Number(item.key.split('W')[1])) };
  const month = Number(item.date_from.slice(5, 7));
  return { top: item.date_from.slice(0, 4), main: MONTHS_SHORT[month - 1] ?? '' };
}

function titleOf(item: ReportPeriod, type: ReportType) {
  if (type === 'week') return item.label;
  const name = item.label.replace(/\s*\d{4}$/, '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function Segmented({ value, onChange }: { value: ReportType; onChange: (t: ReportType) => void }) {
  return (
    <View style={styles.segmented}>
      {TYPES.map((t) => {
        const active = t.value === value;
        return (
          <Pressable
            key={t.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(t.value)}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Row({ item, type, last }: { item: ReportPeriod; type: ReportType; last: boolean }) {
  const badge = badgeOf(item, type);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Raport: ${item.label}${item.closed ? '' : ', w toku'}`}
      onPress={() =>
        router.push({ pathname: '/reports/[type]/[key]', params: { type, key: item.key } })
      }
      style={({ pressed }) => [styles.row, !last && styles.rowRule, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.badge, !item.closed && styles.badgeLive]}>
        <Text style={[styles.badgeTop, !item.closed && { color: colors.primary }]}>
          {badge.top}
        </Text>
        <Text style={styles.badgeMain}>{badge.main}</Text>
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {titleOf(item, type)}
      </Text>
      {!item.closed ? (
        <View style={styles.live}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>w toku</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={16} color="#B4BAC8" />
    </Pressable>
  );
}

export default function ReportsScreen() {
  const params = useLocalSearchParams<{ type?: string }>();
  const [type, setType] = useState<ReportType>(params.type === 'week' ? 'week' : 'month');
  const reports = useReports(type);
  const items = useMemo(
    () => (reports.data?.type === type ? reports.data.items : []),
    [reports.data, type],
  );

  const groups = useMemo(() => {
    const byYear = new Map<string, ReportPeriod[]>();
    for (const item of items) {
      const year = item.date_to.slice(0, 4);
      byYear.set(year, [...(byYear.get(year) ?? []), item]);
    }
    return [...byYear.entries()];
  }, [items]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenGradient />
      <ScrollView
        contentContainerStyle={styles.list}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={reports.isRefetching}
            onRefresh={() => void reports.refetch()}
          />
        }
      >
        <Segmented value={type} onChange={setType} />
        {reports.isPending ? (
          <ActivityIndicator style={{ marginTop: spacing.lg }} />
        ) : reports.isError ? (
          <View style={styles.error}>
            <ErrorText>{reports.error.message}</ErrorText>
            <Button
              title="Spróbuj ponownie"
              variant="secondary"
              onPress={() => void reports.refetch()}
            />
          </View>
        ) : items.length === 0 ? (
          <Text style={styles.empty}>Raporty pojawią się po dodaniu pierwszych transakcji.</Text>
        ) : (
          groups.map(([year, rows]) => (
            <View key={year} style={{ gap: spacing.sm }}>
              {groups.length > 1 || type === 'week' ? (
                <Text style={styles.year}>{year}</Text>
              ) : null}
              <View style={styles.card}>
                {rows.map((item, i) => (
                  <Row key={item.key} item={item} type={type} last={i === rows.length - 1} />
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.md, gap: spacing.lg, paddingBottom: 40 },
  error: { gap: spacing.sm },
  empty: { textAlign: 'center', color: colors.muted, marginTop: spacing.lg },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
  },
  segment: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segmentActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#1E1B4B',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  segmentTextActive: { color: colors.text },
  year: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    letterSpacing: 1,
    marginLeft: spacing.xs,
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12 },
  rowRule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(30,27,75,0.1)' },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLive: { backgroundColor: '#EEF2FF' },
  badgeTop: { fontSize: 9, fontWeight: '700', color: colors.muted, letterSpacing: 0.6 },
  badgeMain: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: -1 },
  title: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.text },
  live: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  liveText: { fontSize: 12, fontWeight: '600', color: colors.primary },
});
