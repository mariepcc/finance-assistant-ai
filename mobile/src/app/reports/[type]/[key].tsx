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
import { KpiTiles } from '@/components/reports/KpiTiles';
import { SummaryCard } from '@/components/reports/SummaryCard';
import { colors, spacing, status } from '@/components/theme';
import { Button, Centered, ErrorText } from '@/components/ui';
import { useReport, useReportSummary } from '@/hooks/queries';
import { formatMoney, formatPct, monthTitle, shortDate } from '@/lib/format';
import type { Report, ReportType } from '@/lib/types';

const WEEKDAYS = ['pn', 'wt', 'śr', 'czw', 'pt', 'sb', 'nd'];
const WEEKDAYS_LONG = ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'niedz.'];
const PREVIOUS = '#C3C9D4';
const INCOME = colors.income;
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

function TrendChart({ report }: { report: Report }) {
  return (
    <GroupedColumns
      labels={report.trend.map((t) => t.label)}
      titles={report.trend.map((t) => monthTitle(t.key))}
      series={[
        { name: 'Wydatki', color: EXPENSE, values: report.trend.map((t) => Number(t.expense)) },
        { name: 'Przychody', color: INCOME, values: report.trend.map((t) => Number(t.income)) },
      ]}
      currency={report.currency}
      summary={`Przychody i wydatki w ostatnich ${report.trend.length} miesiącach`}
    />
  );
}

function Highlights({ report }: { report: Report }) {
  const money = (v: string) => formatMoney(v, report.currency);
  const { biggest_increase: up, biggest_decrease: down } = report;
  if (!report.top_expenses.length && !up && !down && !report.unusual_expenses.length) return null;
  return (
    <Card title="Najważniejsze">
      {report.top_expenses.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.subTitle}>Największe wydatki</Text>
          {report.top_expenses.map((t, i) => (
            <View key={`${t.occurred_on}-${i}`} style={styles.row}>
              <Text style={styles.rank}>{i + 1}</Text>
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
      ) : null}
      {up || down ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.subTitle}>Zmiany w kategoriach</Text>
          {up ? (
            <Text style={styles.line}>
              <Text style={styles.strong}>{up.name}</Text> najbardziej w górę: {money(up.amount)}{' '}
              zamiast {money(up.previous_amount)}
            </Text>
          ) : null}
          {down ? (
            <Text style={styles.line}>
              <Text style={styles.strong}>{down.name}</Text> najbardziej w dół: {money(down.amount)}{' '}
              zamiast {money(down.previous_amount)}
            </Text>
          ) : null}
        </View>
      ) : null}
      {report.unusual_expenses.length || report.unusual_categories.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.subTitle}>Nietypowe</Text>
          {report.unusual_expenses.map((a, i) => (
            <Text key={`u${i}`} style={styles.line}>
              {shortDate(a.occurred_on)} · <Text style={styles.strong}>{a.note || a.category}</Text>{' '}
              {money(a.amount)}, zwykle ok. {money(a.median_amount)}
            </Text>
          ))}
          {report.unusual_categories.map((c) => (
            <Text key={c.category} style={styles.line}>
              <Text style={styles.strong}>{c.category}</Text>: {money(c.total)}, typowo ok.{' '}
              {money(c.expected)}
            </Text>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function Budgets({ report }: { report: Report }) {
  const budgets = report.budgets;
  if (!budgets) return null;
  return (
    <Card title="Budżety na koniec miesiąca">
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
              expected={null}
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
            <SummaryCard
              closed={data.closed}
              loading={summary.isPending && summary.fetchStatus !== 'idle'}
              text={summary.data?.text}
              error={summary.error?.message ?? null}
            />
            <KpiTiles report={data} />
            {data.type === 'week' ? (
              <Card title="Wydatki dzień po dniu">
                <WeekChart report={data} />
              </Card>
            ) : null}
            {data.categories.length ? (
              <Card title="Kategorie">
                <CategoryCompare
                  items={data.categories}
                  currency={data.currency}
                  currentLabel={data.type === 'week' ? 'ten tydzień' : data.label}
                  previousLabel={data.previous.label}
                />
              </Card>
            ) : null}
            {data.type === 'month' && data.trend.length ? (
              <Card title="Ostatnie 6 miesięcy">
                <TrendChart report={data} />
              </Card>
            ) : null}
            <Highlights report={data} />
            <Budgets report={data} />
            {Number(data.recurring_total) > 0 ? (
              <Card title="Stałe płatności">
                <Text style={styles.line}>
                  <Text style={styles.strong}>
                    {formatMoney(data.recurring_total, data.currency)}
                  </Text>{' '}
                  z {formatMoney(data.expense, data.currency)} wydatków to subskrypcje i rachunki.
                </Text>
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
  subTitle: { fontSize: 13, fontWeight: '600', color: colors.muted, textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rank: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EEF2FF',
    color: colors.primary,
    textAlign: 'center',
    lineHeight: 22,
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
  },
  rowTitle: { fontSize: 15, color: colors.text, fontWeight: '600' },
  rowMeta: { fontSize: 12, color: colors.muted },
  rowAmount: { fontSize: 15, color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums'] },
  line: { fontSize: 14, lineHeight: 20, color: colors.text },
  strong: { fontWeight: '700' },
  rings: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  ring: { width: 72, alignItems: 'center', gap: 2 },
  ringPct: { position: 'absolute', top: 21, fontSize: 12, fontWeight: '700', color: colors.text },
  ringName: { fontSize: 12, color: colors.muted, maxWidth: 72 },
});
