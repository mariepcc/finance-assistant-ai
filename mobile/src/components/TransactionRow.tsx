import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { categoryIcon, categoryLabel } from '@/lib/categories';
import { mix } from '@/lib/colors';
import { daysAgo, formatMoney, shortDate, today } from '@/lib/format';
import type { Category, Transaction } from '@/lib/types';

import { colors, spacing } from './theme';

const FALLBACK = '#94A3B8';
const ICON = 40;

function dayLabel(iso: string): string {
  if (iso === today()) return 'Dziś';
  if (iso === daysAgo(1)) return 'Wczoraj';
  return shortDate(iso);
}

export function TransactionRow({
  tx,
  byId,
  showDate,
  grouped,
  first,
  last,
}: {
  tx: Transaction;
  byId: Map<string, Category>;
  showDate?: boolean;
  grouped?: boolean;
  first?: boolean;
  last?: boolean;
}) {
  const category = byId.get(tx.category_id);
  const parent = category?.parent_id ? byId.get(category.parent_id) : undefined;
  const color = parent?.color ?? category?.color ?? FALLBACK;
  const label = categoryLabel(category, byId);
  const title = tx.note || label;
  const meta = [tx.note ? label : null, showDate ? dayLabel(tx.occurred_on) : null]
    .filter(Boolean)
    .join(' · ');
  const amount = formatMoney(tx.amount, tx.currency, tx.type);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${amount}${meta ? `, ${meta}` : ''}`}
      onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })}
      style={({ pressed }) => [
        styles.row,
        grouped && styles.grouped,
        grouped && first && styles.first,
        grouped && last && styles.last,
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: mix(color, 0.85) }]}>
        <Ionicons name={categoryIcon(category?.icon ? category : parent)} size={18} color={color} />
      </View>
      <View style={[styles.body, grouped && !last && styles.separator]}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {tx.recurring_id ? (
              <Ionicons
                name="repeat"
                size={13}
                color={colors.muted}
                accessibilityLabel="Stała płatność"
              />
            ) : null}
          </View>
          {meta ? (
            <Text style={styles.meta} numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.amount, tx.type === 'income' && { color: colors.income }]}>
          {amount}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grouped: {
    backgroundColor: 'rgba(255,255,255,0.55)',
    marginHorizontal: spacing.md,
    paddingLeft: 14,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  first: {
    borderTopWidth: 1,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  last: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
  },
  icon: {
    width: ICON,
    height: ICON,
    borderRadius: ICON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingRight: 14,
  },
  separator: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(79,70,229,0.12)',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
  amount: { fontSize: 15, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
});
