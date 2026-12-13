import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ScreenGradient } from '@/components/ScreenGradient';
import { useTabBarSpace } from '@/components/tabBar';
import { colors, radius, spacing } from '@/components/theme';
import { TransactionRow } from '@/components/TransactionRow';
import { Centered, Chip, ErrorText } from '@/components/ui';
import { useCategories, useTransactions } from '@/hooks/queries';
import { categoryIcon } from '@/lib/categories';
import { formatDayHeader, formatMoney, monthRange } from '@/lib/format';
import type { Transaction, TransactionFilters, TransactionType } from '@/lib/types';

type Period = 'this' | 'last' | 'all';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'this', label: 'Ten miesiąc' },
  { key: 'last', label: 'Poprzedni' },
  { key: 'all', label: 'Wszystko' },
];

const TYPES: { key: TransactionType | undefined; label: string }[] = [
  { key: undefined, label: 'Wszystkie' },
  { key: 'expense', label: 'Wydatki' },
  { key: 'income', label: 'Przychody' },
];

function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

interface DaySection {
  title: string;
  data: Transaction[];
  expense: number;
  currency: string;
}

function groupByDay(items: Transaction[]) {
  const sections: DaySection[] = [];
  for (const tx of items) {
    let section = sections[sections.length - 1];
    if (section?.title !== tx.occurred_on) {
      section = { title: tx.occurred_on, data: [], expense: 0, currency: tx.currency };
      sections.push(section);
    }
    section.data.push(tx);
    if (tx.type === 'expense') section.expense += Number(tx.amount);
  }
  return sections;
}

export default function TransactionsScreen() {
  const tabSpace = useTabBarSpace();
  const [period, setPeriod] = useState<Period>('this');
  const [type, setType] = useState<TransactionType | undefined>(undefined);
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());

  const filters = useMemo<TransactionFilters>(() => {
    const range = period === 'all' ? {} : monthRange(period === 'this' ? 0 : -1);
    return { ...range, type, category_id: categoryId, q: q || undefined };
  }, [period, type, categoryId, q]);

  const categories = useCategories();
  const list = useTransactions(filters);
  const byId = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );
  const visibleCategories = (categories.data ?? []).filter(
    (c) => c.parent_id === null && (!type || c.kind === type),
  );
  const sections = useMemo(
    () => groupByDay(list.data?.pages.flatMap((p) => p.items) ?? []),
    [list.data],
  );

  function changeType(next: TransactionType | undefined) {
    setType(next);
    if (next && categoryId && byId.get(categoryId)?.kind !== next) setCategoryId(undefined);
  }

  return (
    <View style={{ flex: 1 }}>
      <ScreenGradient />
      <View style={styles.filters}>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Szukaj w notatkach"
            placeholderTextColor={colors.muted}
            clearButtonMode="while-editing"
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {PERIODS.map((p) => (
            <Chip
              soft
              key={p.key}
              label={p.label}
              selected={period === p.key}
              onPress={() => setPeriod(p.key)}
            />
          ))}
          <View style={styles.divider} />
          {TYPES.map((t) => (
            <Chip
              soft
              key={t.label}
              label={t.label}
              selected={type === t.key}
              onPress={() => changeType(t.key)}
            />
          ))}
        </ScrollView>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {visibleCategories.map((c) => (
            <Chip
              soft
              key={c.id}
              label={c.name}
              color={c.color ?? undefined}
              icon={categoryIcon(c)}
              selected={categoryId === c.id}
              onPress={() => setCategoryId(categoryId === c.id ? undefined : c.id)}
            />
          ))}
        </ScrollView>
      </View>

      {list.isPending ? (
        <Centered>
          <ActivityIndicator />
        </Centered>
      ) : list.isError ? (
        <Centered>
          <ErrorText>{list.error.message}</ErrorText>
        </Centered>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(tx) => tx.id}
          renderSectionHeader={({ section }) => (
            <View style={styles.dayHeader}>
              <Text style={styles.dayTitle}>{formatDayHeader(section.title)}</Text>
              {section.expense > 0 ? (
                <Text style={styles.dayTotal}>
                  −{formatMoney(section.expense.toFixed(2), section.currency)}
                </Text>
              ) : null}
            </View>
          )}
          renderItem={({ item, index, section }) => (
            <TransactionRow
              tx={item}
              byId={byId}
              grouped
              first={index === 0}
              last={index === section.data.length - 1}
            />
          )}
          stickySectionHeadersEnabled={false}
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          refreshControl={
            <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>Brak transakcji dla wybranych filtrów.</Text>
          }
          ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator /> : undefined}
          contentContainerStyle={{ paddingBottom: tabSpace + 80 }}
        />
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dodaj transakcję"
        style={[styles.fab, { bottom: tabSpace }]}
        onPress={() => router.push('/transaction/new')}
      >
        <Ionicons name="add" size={30} color={colors.primaryText} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { paddingTop: spacing.sm, gap: spacing.sm },
  search: {
    marginHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, color: colors.text },
  row: { gap: spacing.sm, paddingHorizontal: spacing.md },
  divider: { width: 1, backgroundColor: colors.border, marginHorizontal: spacing.xs },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md + spacing.xs,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  dayTitle: { color: colors.text, fontSize: 14, fontWeight: '700', textTransform: 'capitalize' },
  dayTotal: { color: colors.muted, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', color: colors.muted, marginTop: spacing.lg },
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
