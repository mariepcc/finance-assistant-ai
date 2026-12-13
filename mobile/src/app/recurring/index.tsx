import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CalendarLeaf } from '@/components/dashboard/UpcomingPayments';
import { ScreenGradient } from '@/components/ScreenGradient';
import { colors, spacing, tones } from '@/components/theme';
import { Centered, ErrorText } from '@/components/ui';
import { useCategories, useRecurringList, useUpdateRecurring } from '@/hooks/queries';
import { categoryIcon } from '@/lib/categories';
import { mix } from '@/lib/colors';
import { daysUntil, formatMoney, formatSchedule, plural } from '@/lib/format';
import type { RecurringList, RecurringRule } from '@/lib/types';

const FALLBACK = '#94A3B8';
const SOON_DAYS = 7;

function GrowBar({ share, color }: { share: number; color: string }) {
  const [grow] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(grow, {
      toValue: Math.max(Math.min(share, 1), 0),
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [grow, share]);

  return (
    <View style={styles.track}>
      <Animated.View
        style={[
          styles.bar,
          {
            backgroundColor: color,
            width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          },
        ]}
      />
    </View>
  );
}

function Summary({ data }: { data: RecurringList }) {
  const currency = data.items[0]?.currency ?? 'PLN';
  const active = data.items.filter((r) => r.active).length;
  const income = Number(data.monthly_income);
  const expense = Number(data.monthly_expense);
  const scale = Math.max(income, expense, 1);
  const left = income - expense;

  return (
    <View style={styles.summary}>
      <Text style={styles.kicker}>
        MIESIĘCZNIE · {active}{' '}
        {plural(active, 'AKTYWNA PŁATNOŚĆ', 'AKTYWNE PŁATNOŚCI', 'AKTYWNYCH PŁATNOŚCI')}
      </Text>
      <View style={styles.compare}>
        <View style={styles.side}>
          <View style={styles.labelRow}>
            <View style={[styles.dot, { backgroundColor: tones.income }]} />
            <Text style={styles.sideLabel}>Stałe przychody</Text>
          </View>
          <Text style={styles.sideValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(data.monthly_income, currency, income > 0 ? 'income' : undefined)}
          </Text>
          <GrowBar share={income / scale} color={tones.income} />
        </View>
        <View style={styles.side}>
          <View style={styles.labelRow}>
            <View style={[styles.dot, { backgroundColor: tones.expense }]} />
            <Text style={styles.sideLabel}>Stałe wydatki</Text>
          </View>
          <Text style={styles.sideValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(data.monthly_expense, currency)}
          </Text>
          <GrowBar share={expense / scale} color={tones.expense} />
        </View>
      </View>
      <View style={styles.result}>
        {income > 0 ? (
          <Text style={styles.resultText}>
            {left >= 0 ? 'Po stałych opłatach zostaje ' : 'Stałe opłaty przewyższają przychody o '}
            <Text style={styles.resultStrong}>
              {formatMoney(Math.abs(left).toFixed(2), currency)}
            </Text>
            {left >= 0 ? ` · opłaty to ${Math.round((expense / income) * 100)}% przychodów` : ''}
          </Text>
        ) : (
          <Text style={styles.resultText}>
            Dodaj stały przychód, np. pensję, żeby zobaczyć, ile zostaje po opłatach.
          </Text>
        )}
      </View>
    </View>
  );
}

function SoftToggle({
  value,
  disabled,
  onChange,
  label,
}: {
  value: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  const [anim] = useState(() => new Animated.Value(value ? 1 : 0));

  useEffect(() => {
    Animated.timing(anim, {
      toValue: value ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [anim, value]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onChange(!value)}
    >
      <Animated.View
        style={[
          styles.toggle,
          {
            backgroundColor: anim.interpolate({
              inputRange: [0, 1],
              outputRange: ['rgba(15,23,42,0.08)', '#9CA3AF'],
            }),
          },
        ]}
      >
        <Animated.View
          style={[
            styles.thumb,
            {
              transform: [
                { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, 14] }) },
              ],
            },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

function RecurringRow({ rule, last }: { rule: RecurringRule; last: boolean }) {
  const update = useUpdateRecurring();
  const soon = rule.active && daysUntil(rule.next_due_on) <= SOON_DAYS;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/recurring/[id]', params: { id: rule.id } })}
      style={({ pressed }) => [styles.row, !last && styles.separator, pressed && { opacity: 0.7 }]}
    >
      <View style={!rule.active && { opacity: 0.45 }}>
        <CalendarLeaf iso={rule.next_due_on} soon={soon} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.title, !rule.active && styles.mutedText]} numberOfLines={1}>
          {rule.name}
        </Text>
        <Text style={styles.note} numberOfLines={1}>
          {rule.active
            ? formatSchedule(rule.frequency, rule.day_of_month, rule.month)
            : 'wstrzymana'}
        </Text>
      </View>
      <Text
        style={[
          styles.amount,
          rule.type === 'income' && { color: colors.income },
          !rule.active && styles.mutedText,
        ]}
      >
        {formatMoney(rule.amount, rule.currency, rule.type)}
      </Text>
      <SoftToggle
        value={rule.active}
        disabled={update.isPending}
        onChange={(active) => update.mutate({ id: rule.id, input: { active } })}
        label={rule.active ? 'Wstrzymaj płatność' : 'Wznów płatność'}
      />
    </Pressable>
  );
}

type CategoryGroup = {
  key: string;
  name: string;
  color: string;
  icon: ReturnType<typeof categoryIcon>;
  monthly: number;
  currency: string;
  rules: RecurringRule[];
};

function Group({ group }: { group: CategoryGroup }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.groupHead}>
        <View style={[styles.groupIcon, { backgroundColor: mix(group.color, 0.85) }]}>
          <Ionicons name={group.icon} size={15} color={group.color} />
        </View>
        <Text style={styles.groupTitle} numberOfLines={1}>
          {group.name}
        </Text>
        {group.monthly > 0 ? (
          <Text style={styles.groupSum}>
            {formatMoney(group.monthly.toFixed(2), group.currency)} / mies.
          </Text>
        ) : null}
      </View>
      <View style={styles.card}>
        {group.rules.map((rule, i) => (
          <RecurringRow key={rule.id} rule={rule} last={i === group.rules.length - 1} />
        ))}
      </View>
    </View>
  );
}

export default function RecurringScreen() {
  const list = useRecurringList();
  const categories = useCategories();
  const byId = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c])),
    [categories.data],
  );

  const items = list.data?.items;
  const groups = useMemo(() => {
    const map = new Map<string, CategoryGroup>();
    for (const rule of items ?? []) {
      const category = byId.get(rule.category_id);
      const top = category?.parent_id ? byId.get(category.parent_id) : category;
      const key = top?.id ?? 'other';
      const group = map.get(key) ?? {
        key,
        name: top?.name ?? 'Inne',
        color: top?.color ?? FALLBACK,
        icon: categoryIcon(top),
        monthly: 0,
        currency: rule.currency,
        rules: [],
      };
      group.rules.push(rule);
      if (rule.active) group.monthly += Number(rule.monthly_amount);
      map.set(key, group);
    }
    const byDue = (a: RecurringRule, b: RecurringRule) =>
      Number(b.active) - Number(a.active) || a.next_due_on.localeCompare(b.next_due_on);
    return [...map.values()]
      .map((g) => ({ ...g, rules: [...g.rules].sort(byDue) }))
      .sort((a, b) => b.monthly - a.monthly || a.name.localeCompare(b.name, 'pl'));
  }, [items, byId]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenGradient />
      {list.isPending ? (
        <Centered>
          <ActivityIndicator />
        </Centered>
      ) : list.isError ? (
        <Centered>
          <ErrorText>{list.error.message}</ErrorText>
        </Centered>
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={
            <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
          }
        >
          {list.data.items.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name="repeat" size={28} color={colors.muted} />
              </View>
              <Text style={styles.emptyTitle}>Brak stałych płatności</Text>
              <Text style={styles.emptyText}>
                Dodaj je przyciskiem + albo napisz na czacie, np. „Spotify 23,99 zł co miesiąc”.
              </Text>
            </View>
          ) : (
            <>
              <Summary data={list.data} />
              {groups.map((group) => (
                <Group key={group.key} group={group} />
              ))}
            </>
          )}
        </ScrollView>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dodaj stałą płatność"
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.8 }]}
        onPress={() => router.push('/recurring/new')}
      >
        <Ionicons name="add" size={30} color={colors.primaryText} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.lg, paddingBottom: 110 },
  summary: {
    gap: spacing.md,
    padding: 20,
    borderRadius: 24,
    backgroundColor: '#1F2937',
    shadowColor: '#0F172A',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.55)',
    letterSpacing: 1.2,
  },
  compare: { flexDirection: 'row', gap: 20 },
  side: { flex: 1, gap: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  sideLabel: { fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  sideValue: {
    fontSize: 24,
    fontWeight: '300',
    color: '#FFFFFF',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    marginTop: 4,
  },
  bar: { height: 6, borderRadius: 3 },
  result: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.15)',
  },
  resultText: { fontSize: 13, color: 'rgba(255,255,255,0.7)', lineHeight: 19 },
  resultStrong: { color: '#FFFFFF', fontWeight: '700', fontVariant: ['tabular-nums'] },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: spacing.xs },
  groupIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
  groupSum: { fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  card: {
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  toggle: { width: 36, height: 22, borderRadius: 11, padding: 3 },
  thumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOpacity: 0.15,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  separator: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(15,23,42,0.1)',
  },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  note: { fontSize: 12, color: colors.muted },
  mutedText: { color: colors.muted },
  amount: { fontSize: 15, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', gap: spacing.sm, paddingTop: 80 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  emptyText: {
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: spacing.lg,
  },
  fab: {
    position: 'absolute',
    right: spacing.md,
    bottom: 32,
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
