import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatMoney, formatPct } from '@/lib/format';
import type { CategoryChange } from '@/lib/types';

import { colors, radius, spacing } from '../theme';

const REFERENCE = '#C3C9D4';
const VISIBLE = 5;

function changeText(c: CategoryChange): string {
  if (c.change_pct === null) return Number(c.amount) > 0 ? 'nowa' : '';
  const value = Number(c.change_pct);
  if (value === 0) return 'bez zmian';
  return `${value > 0 ? '↑' : '↓'} ${formatPct(c.change_pct.replace('-', ''))}`;
}

export function CategoryCompare({
  items,
  currency,
  currentLabel,
  previousLabel,
}: {
  items: CategoryChange[];
  currency: string;
  currentLabel: string;
  previousLabel: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const scale = Math.max(...items.flatMap((c) => [Number(c.amount), Number(c.previous_amount)]), 1);
  const shown = expanded ? items : items.slice(0, VISIBLE);

  return (
    <View style={{ gap: spacing.md }}>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.text }]} />
          <Text style={styles.legendText}>{currentLabel} (kolor kategorii)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: REFERENCE }]} />
          <Text style={styles.legendText}>{previousLabel}</Text>
        </View>
      </View>
      {shown.map((c) => {
        const color = c.color ?? colors.primary;
        return (
          <View
            key={c.category_id}
            style={{ gap: 6 }}
            accessible
            accessibilityLabel={`${c.name}: ${formatMoney(c.amount, currency)}, wcześniej ${formatMoney(
              c.previous_amount,
              currency,
            )}`}
          >
            <View style={styles.header}>
              <View style={[styles.dot, { backgroundColor: color }]} />
              <Text style={styles.name} numberOfLines={1}>
                {c.name}
              </Text>
              <Text style={styles.change}>{changeText(c)}</Text>
              <Text style={styles.amount}>{formatMoney(c.amount, currency)}</Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.bar,
                  { width: `${(Number(c.amount) / scale) * 100}%`, backgroundColor: color },
                ]}
              />
            </View>
            <View style={styles.previousRow}>
              <View style={styles.track}>
                <View
                  style={[
                    styles.previous,
                    { width: `${(Number(c.previous_amount) / scale) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.previousAmount}>{formatMoney(c.previous_amount, currency)}</Text>
            </View>
          </View>
        );
      })}
      {items.length > VISIBLE ? (
        <Pressable accessibilityRole="button" onPress={() => setExpanded((v) => !v)} hitSlop={8}>
          <Text style={styles.more}>
            {expanded ? 'Pokaż mniej' : `Pokaż wszystkie (${items.length})`}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 4, borderRadius: 2 },
  legendText: { fontSize: 12, color: colors.muted },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { flex: 1, fontSize: 15, color: colors.text, fontWeight: '600' },
  change: { fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'] },
  amount: { fontSize: 15, color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums'] },
  track: { flex: 1, height: 8, justifyContent: 'center' },
  bar: { height: 8, borderRadius: radius.pill, minWidth: 2 },
  previousRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  previous: { height: 4, borderRadius: radius.pill, backgroundColor: REFERENCE, minWidth: 2 },
  previousAmount: { fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'] },
  more: { fontSize: 14, fontWeight: '600', color: colors.primary },
});
