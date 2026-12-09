import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { categoryIcon } from '@/lib/categories';
import { mix } from '@/lib/colors';
import { daysAgo, formatMoney, shortDate, today } from '@/lib/format';
import type { Category, Transaction } from '@/lib/types';

import { colors } from '../theme';

const FALLBACK = '#94A3B8';

function dayLabel(iso: string): string {
  if (iso === today()) return 'Dziś';
  if (iso === daysAgo(1)) return 'Wczoraj';
  return shortDate(iso);
}

export function RecentTransactions({
  items,
  byId,
}: {
  items: Transaction[];
  byId: Map<string, Category>;
}) {
  return (
    <View style={{ gap: 4 }}>
      {items.map((tx) => {
        const category = byId.get(tx.category_id);
        const parent = category?.parent_id ? byId.get(category.parent_id) : undefined;
        const color = parent?.color ?? category?.color ?? FALLBACK;
        const name = category?.name ?? 'Kategoria';
        const title = tx.note || name;
        const income = tx.type === 'income';
        return (
          <Pressable
            key={tx.id}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${formatMoney(tx.amount, tx.currency, tx.type)}, ${dayLabel(
              tx.occurred_on,
            )}`}
            onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
          >
            <View style={[styles.icon, { backgroundColor: mix(color, 0.85) }]}>
              <Ionicons name={categoryIcon(category?.icon ? category : parent)} size={18} color={color} />
            </View>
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
              <Text style={styles.meta} numberOfLines={1}>
                {tx.note ? `${name} · ` : ''}
                {dayLabel(tx.occurred_on)}
              </Text>
            </View>
            <Text style={[styles.amount, income && { color: colors.income }]}>
              {formatMoney(tx.amount, tx.currency, tx.type)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
  amount: { fontSize: 15, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
});
