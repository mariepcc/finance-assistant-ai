import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OUTLOOK, outlookOf } from '@/lib/budgetOutlook';
import { mix } from '@/lib/colors';
import { formatMoney, formatPct } from '@/lib/format';
import type { Dashboard, DashboardBudget } from '@/lib/types';

import { BudgetRing } from '../BudgetRing';
import { colors, radius, spacing } from '../theme';

const SIZE = 68;
const FALLBACK = '#94A3B8';

export function BudgetRings({ data, limit }: { data: Dashboard; limit?: number }) {
  const { currency } = data;
  const [selected, setSelected] = useState<string | null>(null);
  if (data.budgets.length === 0) {
    return (
      <Text style={styles.empty}>
        Nie masz jeszcze budżetów. Napisz na czacie np. „ustaw budżet na jedzenie 1200 zł”.
      </Text>
    );
  }
  const budgets = [...data.budgets]
    .sort((a, b) => Number(b.used_pct) - Number(a.used_pct))
    .slice(0, limit ?? data.budgets.length);

  const active = budgets.find((b) => b.category_id === selected) ?? null;

  return (
    <View style={{ gap: spacing.md }}>
      <View style={styles.row}>
        {budgets.map((b) => {
          const p = OUTLOOK[outlookOf(b)];
          const color = b.color ?? FALLBACK;
          const isActive = b.category_id === selected;
          return (
            <Pressable
              key={b.category_id}
              accessibilityRole="button"
              accessibilityState={{ expanded: isActive }}
              accessibilityLabel={`${b.category}: wykorzystano ${formatPct(b.used_pct)}, ${p.label}`}
              onPress={() => setSelected(isActive ? null : b.category_id)}
              style={({ pressed }) => [
                styles.item,
                selected !== null && !isActive && { opacity: 0.45 },
                pressed && { transform: [{ scale: 0.96 }] },
              ]}
            >
              <View style={styles.ringWrap}>
                <BudgetRing
                  id={b.category_id}
                  used={Number(b.used_pct)}
                  color={color}
                  size={SIZE}
                  stroke={6}
                />
                <View style={styles.ringCenter}>
                  <Text style={styles.pct}>
                    {Math.round(Number(b.used_pct))}
                    <Text style={styles.pctSign}>%</Text>
                  </Text>
                </View>
              </View>
              <Text style={styles.name} numberOfLines={1}>
                {b.category}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {active ? <Details budget={active} currency={currency} /> : null}
    </View>
  );
}

function Details({ budget, currency }: { budget: DashboardBudget; currency: string }) {
  const p = OUTLOOK[outlookOf(budget)];
  const remaining = Number(budget.remaining);
  const money = (v: string) => formatMoney(v, currency);
  return (
    <View style={[styles.details, { backgroundColor: mix(budget.color ?? FALLBACK, 0.93) }]}>
      <View style={styles.detailsHead}>
        <Text style={styles.detailsAmount}>
          {money(budget.spent)}
          <Text style={styles.detailsOf}> z {money(budget.limit)}</Text>
        </Text>
        <View style={styles.pill}>
          <Ionicons name={p.icon} size={12} color={p.color} />
          <Text style={styles.pillText}>{p.label}</Text>
        </View>
      </View>
      <Text style={styles.detail}>
        {remaining >= 0
          ? `Zostało ${money(budget.remaining)}`
          : `Ponad limit o ${money(String(-remaining))}`}
      </Text>
      <Pressable
        accessibilityRole="button"
        hitSlop={8}
        onPress={() =>
          router.push({
            pathname: '/budget/[categoryId]',
            params: { categoryId: budget.category_id },
          })
        }
        style={styles.link}
      >
        <Text style={styles.linkText}>Zmień limit</Text>
        <Ionicons name="chevron-forward" size={14} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  item: { width: '24%', alignItems: 'center', gap: 6 },
  details: { borderRadius: radius.md, padding: spacing.md, gap: 6 },
  detailsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detailsAmount: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  detailsOf: { fontSize: 14, fontWeight: '400', color: colors.muted },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  linkText: { fontSize: 14, fontWeight: '600', color: colors.primary },
  ringWrap: { width: SIZE, height: SIZE },
  ringCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pct: {
    fontSize: 17,
    fontWeight: '300',
    color: colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  pctSign: { fontSize: 11, fontWeight: '400', color: colors.muted },
  name: { fontSize: 13, fontWeight: '600', color: colors.text },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  pillText: { fontSize: 11, fontWeight: '600', color: colors.text },
  detail: { fontSize: 12, color: colors.text, fontVariant: ['tabular-nums'] },
  empty: { fontSize: 14, color: colors.muted, lineHeight: 20, marginTop: -spacing.xs },
});
