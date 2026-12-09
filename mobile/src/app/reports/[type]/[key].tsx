import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BudgetRing } from '@/components/BudgetRing';
import { Card } from '@/components/dashboard/Card';
import { CategoryCompare } from '@/components/reports/CategoryCompare';
import { GroupedColumns } from '@/components/reports/GroupedColumns';
import { ReportHero } from '@/components/reports/ReportHero';
import { SummaryCard } from '@/components/reports/SummaryCard';
import { TrendArea } from '@/components/reports/TrendArea';
import { ScreenGradient } from '@/components/ScreenGradient';
import { colors, spacing, status } from '@/components/theme';
import { Button, Centered, ErrorText } from '@/components/ui';
import { useReport, useReportSummary } from '@/hooks/queries';
import { mix, shade } from '@/lib/colors';
import { formatMoney, formatPct, monthTitle, shortDate } from '@/lib/format';
import type { CategoryChange, Report, ReportType } from '@/lib/types';

const WEEKDAYS = ['pn', 'wt', 'śr', 'czw', 'pt', 'sb', 'nd'];
const WEEKDAYS_LONG = ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'niedz.'];
const PREVIOUS = '#C3C9D4';
const EXPENSE = colors.primary;

function WeekChart({ report }: { report: Report }) {
  const current = report.daily.map((d) => Number(d.amount));
  const previous = report.previous_daily.map((d) => Number(d.amount));
  return (
    <GroupedColumns
      labels={WEEKDAYS}
      titles={report.daily.map((d, i) => `${WEEKDAYS_LONG[i]} ${shortDate(d.day)}`)}
      series={[
        { name: 'Ten tydzień', color: EXPENSE, values: current },
        { name: `Poprzedni (${report.previous.label})`, color: PREVIOUS, values: previous },
      ]}
      currency={report.currency}
      totalLabel="Cały tydzień"
      summary={`Wydatki dzień po dniu: razem ${formatMoney(report.expense, report.currency)}, tydzień wcześniej ${formatMoney(report.previous.expense, report.currency)}`}
    />
  );
}

function ChangeTile({
  change,
  direction,
  money,
}: {
  change: CategoryChange;
  direction: 'up' | 'down';
  money: (v: string) => string;
}) {
  const color = change.color ?? colors.primary;
  const pct = change.change_pct !== null ? Math.abs(Number(change.change_pct)) : null;
  return (
    <View style={[styles.changeTile, { backgroundColor: mix(color, 0.9) }]}>
      <View style={styles.changeHead}>
        <Ionicons
          name={direction === 'up' ? 'trending-up' : 'trending-down'}
          size={16}
          color={shade(color, 0.2)}
        />
        <Text style={styles.changeKicker}>
          {direction === 'up' ? 'Najwięcej w górę' : 'Najwięcej w dół'}
        </Text>
      </View>
      <Text style={styles.changeName} numberOfLines={1}>
        {change.name}
      </Text>
      <Text style={styles.changeValue}>
        {pct !== null
          ? `${direction === 'up' ? '+' : '−'}${formatPct(String(Math.round(pct)))}`
          : money(change.amount)}
      </Text>
      <Text style={styles.changeMeta} numberOfLines={1}>
        {money(change.previous_amount)} → {money(change.amount)}
      </Text>
    </View>
  );
}

function Highlights({ report }: { report: Report }) {
  const money = (v: string) => formatMoney(v, report.currency);
  const { biggest_increase: up, biggest_decrease: down } = report;
  const unusual = report.unusual_expenses.length || report.unusual_categories.length;
  if (!report.top_expenses.length && !up && !down && !unusual) return null;
  return (
    <>
      {report.top_expenses.length ? (
        <Card title="Największe wydatki" glass>
          <View style={{ gap: 12 }}>
            {report.top_expenses.map((t, i) => (
              <View key={`${t.occurred_on}-${i}`} style={styles.row}>
                <View style={styles.medal}>
                  <Text style={styles.medalText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {t.note || t.subcategory || t.category}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {shortDate(t.occurred_on)} ·{' '}
                    {t.subcategory ? `${t.category} › ${t.subcategory}` : t.category}
                  </Text>
                </View>
                <Text style={styles.rowAmount}>{money(t.amount)}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
      {up || down ? (
        <View style={styles.changes}>
          {up ? <ChangeTile change={up} direction="up" money={money} /> : null}
          {down ? <ChangeTile change={down} direction="down" money={money} /> : null}
        </View>
      ) : null}
      {unusual ? (
        <Card title="Nietypowe" glass>
          <View style={{ gap: 12 }}>
            {report.unusual_expenses.map((a, i) => (
              <View key={`u${i}`} style={styles.row}>
                <View style={styles.eye}>
                  <Ionicons name="eye-outline" size={16} color="#C98500" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {a.note || a.category}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {shortDate(a.occurred_on)} · zwykle ok. {money(a.median_amount)}
                  </Text>
                </View>
                <Text style={styles.rowAmount}>{money(a.amount)}</Text>
              </View>
            ))}
            {report.unusual_categories.map((c) => (
              <View key={c.category} style={styles.row}>
                <View style={styles.eye}>
                  <Ionicons name="pricetag-outline" size={16} color="#C98500" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {c.category}
                  </Text>
                  <Text style={styles.rowMeta}>typowo ok. {money(c.expected)}</Text>
                </View>
                <Text style={styles.rowAmount}>{money(c.total)}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </>
  );
}

function Budgets({ report }: { report: Report }) {
  const budgets = report.budgets;
  if (!budgets) return null;
  return (
    <Card title="Budżety na koniec miesiąca" glass>
      <Text style={styles.line}>
        W limicie: <Text style={styles.strong}>{budgets.within_limit}</Text> · przekroczone:{' '}
        <Text style={styles.strong}>{budgets.exceeded}</Text>
      </Text>
      <View style={styles.rings}>
        {budgets.items.map((b) => (
          <View
            key={b.category_id}
            style={styles.ring}
            accessible
            accessibilityLabel={`${b.category}: ${formatPct(b.used_pct)} limitu`}
          >
            <BudgetRing
              id={`report-${b.category_id}`}
              used={Number(b.used_pct)}
              color={b.status === 'exceeded' ? status.exceeded : (b.color ?? colors.primary)}
              size={60}
              stroke={6}
            />
            <Text style={styles.ringPct}>{formatPct(String(Math.round(Number(b.used_pct))))}</Text>
            <Text style={styles.ringName} numberOfLines={1}>
              {b.category}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

export default function ReportScreen() {
  const params = useLocalSearchParams<{ type: ReportType; key: string }>();
  const type: ReportType = params.type === 'week' ? 'week' : 'month';
  const report = useReport(type, params.key);
  const data = report.data;
  const summary = useReportSummary(type, params.key, !!data?.closed);

  return (
    <>
      <Stack.Screen
        options={{
          title: data
            ? type === 'week'
              ? `Tydzień ${data.label}`
              : monthTitle(data.key)
            : 'Raport',
        }}
      />
      <ScreenGradient />
      <ScrollView
        contentContainerStyle={styles.container}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={report.isRefetching}
            onRefresh={() => void report.refetch()}
          />
        }
      >
        {report.isPending ? (
          <Centered>
            <ActivityIndicator />
          </Centered>
        ) : report.isError || !data ? (
          <Centered>
            <ErrorText>{report.error?.message ?? 'Nie udało się wczytać raportu'}</ErrorText>
            <Button
              title="Spróbuj ponownie"
              variant="secondary"
              onPress={() => void report.refetch()}
            />
          </Centered>
        ) : (
          <>
            <ReportHero report={data} />
            <SummaryCard
              closed={data.closed}
              loading={summary.isPending && summary.fetchStatus !== 'idle'}
              text={summary.data?.text}
              error={summary.error?.message ?? null}
            />
            {data.type === 'week' ? (
              <Card title="Wydatki dzień po dniu" glass>
                <WeekChart report={data} />
              </Card>
            ) : null}
            {data.categories.length ? (
              <Card title="Kategorie" glass>
                <CategoryCompare
                  items={data.categories}
                  currency={data.currency}
                  currentLabel={data.type === 'week' ? 'ten tydzień' : data.label}
                  previousLabel={data.previous.label}
                />
              </Card>
            ) : null}
            {data.type === 'month' && data.trend.length ? (
              <Card title="Ostatnie 6 miesięcy" glass>
                <TrendArea trend={data.trend} currency={data.currency} />
              </Card>
            ) : null}
            <Highlights report={data} />
            <Budgets report={data} />
            {Number(data.recurring_total) > 0 ? (
              <Card title="Stałe płatności" glass>
                <View style={styles.row}>
                  <View style={styles.repeat}>
                    <Ionicons name="repeat" size={18} color={colors.primary} />
                  </View>
                  <Text style={[styles.line, { flex: 1 }]}>
                    <Text style={styles.strong}>
                      {formatMoney(data.recurring_total, data.currency)}
                    </Text>{' '}
                    z {formatMoney(data.expense, data.currency)} wydatków to subskrypcje i rachunki.
                  </Text>
                </View>
                <View style={styles.shareTrack}>
                  <View
                    style={[
                      styles.shareFill,
                      {
                        width: `${Math.min(
                          (Number(data.recurring_total) / Math.max(Number(data.expense), 1)) * 100,
                          100,
                        )}%`,
                      },
                    ]}
                  />
                </View>
              </Card>
            ) : null}
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowTitle: { fontSize: 15, color: colors.text, fontWeight: '600' },
  rowMeta: { fontSize: 12, color: colors.muted },
  rowAmount: { fontSize: 15, color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums'] },
  line: { fontSize: 14, lineHeight: 20, color: colors.text },
  strong: { fontWeight: '700' },
  rings: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  ring: { width: 72, alignItems: 'center', gap: 2 },
  ringPct: { position: 'absolute', top: 21, fontSize: 12, fontWeight: '700', color: colors.text },
  ringName: { fontSize: 12, color: colors.muted, maxWidth: 72 },
  medal: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  changes: { flexDirection: 'row', gap: spacing.sm },
  changeTile: { flex: 1, borderRadius: 20, padding: 14, gap: 4 },
  changeHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  changeKicker: { fontSize: 12, fontWeight: '600', color: '#475069' },
  changeName: { fontSize: 15, fontWeight: '700', color: colors.text },
  changeValue: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  changeMeta: { fontSize: 12, color: '#475069', fontVariant: ['tabular-nums'] },
  eye: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeat: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareTrack: { height: 8, borderRadius: 4, backgroundColor: '#E6E9F5', overflow: 'hidden' },
  shareFill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
});
