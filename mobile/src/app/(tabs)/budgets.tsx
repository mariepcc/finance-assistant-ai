import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BudgetCarousel } from '@/components/budgets/BudgetCarousel';
import { BudgetRing } from '@/components/BudgetRing';
import { ScreenGradient } from '@/components/ScreenGradient';
import { useTabBarSpace } from '@/components/tabBar';
import { colors, spacing } from '@/components/theme';
import { Button, Centered, ErrorText } from '@/components/ui';
import { useBudgets, useBudgetSuggestions } from '@/hooks/queries';
import { monthKey, monthTitle, shiftMonth } from '@/lib/format';

export default function BudgetsScreen() {
  const tabSpace = useTabBarSpace();
  const current = monthKey();
  const [month, setMonth] = useState(current);
  const budgets = useBudgets(month);
  const suggestions = useBudgetSuggestions();
  const data = budgets.data;
  const canAdd = (suggestions.data ?? []).some((s) => !s.has_budget);

  return (
    <View style={{ flex: 1 }}>
      <ScreenGradient />
      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: tabSpace + 72 }]}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={budgets.isRefetching && !budgets.isPlaceholderData}
            onRefresh={() => {
              void budgets.refetch();
              void suggestions.refetch();
            }}
          />
        }
      >
        <View style={styles.monthBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Poprzedni miesiąc"
            hitSlop={10}
            onPress={() => setMonth(shiftMonth(month, -1))}
          >
            <Ionicons name="chevron-back" size={22} color={colors.primary} />
          </Pressable>
          <Text style={styles.month}>{monthTitle(month)}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Następny miesiąc"
            hitSlop={10}
            disabled={month >= current}
            onPress={() => setMonth(shiftMonth(month, 1))}
          >
            <Ionicons
              name="chevron-forward"
              size={22}
              color={month >= current ? colors.border : colors.primary}
            />
          </Pressable>
        </View>

        {budgets.isPending ? (
          <Centered>
            <ActivityIndicator />
          </Centered>
        ) : budgets.isError || !data ? (
          <Centered>
            <ErrorText>{budgets.error?.message ?? 'Nie udało się wczytać budżetów'}</ErrorText>
          </Centered>
        ) : data.items.length === 0 ? (
          <View style={styles.empty}>
            <BudgetRing id="empty" used={0} color={colors.primary} size={110} />
            <Text style={styles.emptyTitle}>Ustaw pierwszy limit</Text>
            <Text style={styles.emptyText}>
              Limit pilnuje, ile wydajesz w kategorii w miesiącu. Możesz go też ustawić na czacie,
              np. „ustaw budżet na jedzenie 1200 zł”.
            </Text>
            <Button title="Dodaj budżet" onPress={() => router.push('/budget/new')} />
          </View>
        ) : (
          <View style={[styles.sections, budgets.isPlaceholderData && { opacity: 0.5 }]}>
            <BudgetCarousel key={month} data={data} />
          </View>
        )}
      </ScrollView>

      {canAdd && data && data.items.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dodaj budżet"
          style={[styles.fab, { bottom: tabSpace }]}
          onPress={() => router.push('/budget/new')}
        >
          <Ionicons name="add" size={30} color={colors.primaryText} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: spacing.md, paddingBottom: 104, gap: spacing.md },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  month: { fontSize: 18, fontWeight: '700', color: colors.text },
  sections: { flex: 1, justifyContent: 'center', gap: spacing.md },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  emptyText: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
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
