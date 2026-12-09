import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Attention } from '@/components/dashboard/Attention';
import { BalancePager } from '@/components/dashboard/BalancePager';
import { BudgetRings } from '@/components/dashboard/BudgetRings';
import { Card } from '@/components/dashboard/Card';
import { CategoryDonut } from '@/components/dashboard/CategoryDonut';
import { SpendingPaceChart } from '@/components/dashboard/SpendingPaceChart';
import { UpcomingPayments } from '@/components/dashboard/UpcomingPayments';
import { colors, spacing } from '@/components/theme';
import { TransactionRow } from '@/components/TransactionRow';
import { Button, Centered, ErrorText } from '@/components/ui';
import { useCategories, useDashboard, useMe, useTransactions } from '@/hooks/queries';
import { monthKey, monthRange, monthTitle } from '@/lib/format';

const NO_FILTERS = {};
const BUDGETS_SHOWN = 4;
const RECENT_SHOWN = 5;

export default function DashboardScreen() {
  const month = monthKey();
  const insets = useSafeAreaInsets();
  const name = useMe().data?.display_name?.trim().split(/\s+/)[0];
  const dashboard = useDashboard(month);
  const recent = useTransactions(NO_FILTERS);
  const categories = useCategories();
  const byId = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );
  const range = monthRange(0);
  const recentItems = (recent.data?.pages[0]?.items ?? []).filter(
    (t) => t.occurred_on >= range.from && t.occurred_on <= range.to,
  );

  const refresh = () => {
    void dashboard.refetch();
    void recent.refetch();
  };

  const data = dashboard.data;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing.md }]}
        refreshControl={
          <RefreshControl
            refreshing={dashboard.isRefetching && !dashboard.isPlaceholderData}
            onRefresh={refresh}
          />
        }
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting} numberOfLines={1}>
              {name ? `Cześć, ${name}` : 'Cześć!'}
            </Text>
            <Text style={styles.month}>{monthTitle(month)}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Raporty z poprzednich okresów"
            hitSlop={8}
            onPress={() => router.push('/reports')}
            style={({ pressed }) => [styles.reportsButton, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name="document-text-outline" size={20} color={colors.primary} />
          </Pressable>
        </View>

        {dashboard.isPending ? (
          <Centered>
            <ActivityIndicator />
          </Centered>
        ) : dashboard.isError || !data ? (
          <Centered>
            <ErrorText>{dashboard.error?.message ?? 'Nie udało się wczytać pulpitu'}</ErrorText>
            <Button title="Spróbuj ponownie" variant="secondary" onPress={refresh} />
          </Centered>
        ) : (
          <View style={[styles.sections, dashboard.isPlaceholderData && { opacity: 0.5 }]}>
            <BalancePager data={data} />
            <Attention data={data} />

            {data.transaction_count === 0 ? (
              <Card>
                <Text style={styles.emptyTitle}>Pusto w tym miesiącu</Text>
                <Text style={styles.emptyText}>
                  Dodaj pierwszy wydatek przyciskiem + albo napisz na czacie, np. „kawa 14 zł”.
                </Text>
              </Card>
            ) : (
              <>
                <Card title="Tempo wydatków">
                  <SpendingPaceChart data={data} />
                </Card>
                <Card title="Na co wydajesz">
                  <CategoryDonut
                    key={data.month}
                    categories={data.categories}
                    total={data.expense}
                    currency={data.currency}
                  />
                </Card>
              </>
            )}

            <Card
              title="Budżety"
              action={data.budgets.length > 0 ? 'Wszystkie' : undefined}
              onAction={() => router.push('/budgets')}
            >
              <BudgetRings data={data} limit={BUDGETS_SHOWN} />
            </Card>

            {data.upcoming.length > 0 ? (
              <Card
                title="Nadchodzące płatności"
                action="Wszystkie"
                onAction={() => router.push('/recurring')}
              >
                <UpcomingPayments payments={data.upcoming} />
              </Card>
            ) : null}

            {recentItems.length > 0 ? (
              <Card
                title="Ostatnie transakcje"
                action="Wszystkie"
                onAction={() => router.push('/transactions')}
              >
                <View style={styles.recent}>
                  {recentItems.slice(0, RECENT_SHOWN).map((tx) => (
                    <TransactionRow key={tx.id} tx={tx} byId={byId} />
                  ))}
                </View>
              </Card>
            ) : null}

          </View>
        )}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dodaj transakcję"
        style={styles.fab}
        onPress={() => router.push('/transaction/new')}
      >
        <Ionicons name="add" size={30} color={colors.primaryText} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, paddingBottom: 104, gap: spacing.md },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  greeting: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  month: { fontSize: 14, color: colors.muted, marginTop: 2 },
  reportsButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sections: { gap: spacing.md },
  recent: { marginHorizontal: -spacing.md, marginBottom: -spacing.md, overflow: 'hidden' },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  emptyText: { fontSize: 14, color: colors.muted, lineHeight: 20, marginTop: -spacing.sm },
  fab: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});
