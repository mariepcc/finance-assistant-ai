import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { daysUntil, formatMoney, inDays, MONTHS_SHORT } from '@/lib/format';
import type { UpcomingPayment } from '@/lib/types';

import { colors, radius } from '../theme';

const SOON_DAYS = 1;

export function CalendarLeaf({ iso, soon }: { iso: string; soon: boolean }) {
  const [, m, d] = iso.split('-').map(Number) as [number, number, number];
  return (
    <View style={[styles.leaf, soon && styles.leafSoon]}>
      <View style={[styles.leafTop, soon && { backgroundColor: colors.primary }]}>
        <Text style={styles.leafMonth}>{MONTHS_SHORT[m - 1]?.toUpperCase()}</Text>
      </View>
      <Text style={styles.leafDay}>{d}</Text>
    </View>
  );
}

export function UpcomingPayments({ payments }: { payments: UpcomingPayment[] }) {
  return (
    <View style={{ gap: 10 }}>
      {payments.slice(0, 3).map((p) => {
        const soon = daysUntil(p.due_on) <= SOON_DAYS;
        return (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={`${p.name}, ${inDays(p.due_on)}, ${formatMoney(p.amount, p.currency)}`}
            onPress={() => router.push({ pathname: '/recurring/[id]', params: { id: p.id } })}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
          >
            <CalendarLeaf iso={p.due_on} soon={soon} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={[styles.when, soon && styles.whenSoon]}>{inDays(p.due_on)}</Text>
            </View>
            <Text
              style={[styles.amount, p.type === 'income' && { color: colors.income }]}
              numberOfLines={1}
            >
              {formatMoney(p.amount, p.currency, p.type)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  leaf: {
    width: 44,
    borderRadius: radius.sm,
    backgroundColor: '#F6F7FB',
    borderWidth: 1,
    borderColor: '#E6E9F2',
    overflow: 'hidden',
    alignItems: 'center',
  },
  leafSoon: { borderColor: '#D6DCE4', backgroundColor: '#F1F5F9' },
  leafTop: { alignSelf: 'stretch', backgroundColor: '#A5ACBD', paddingVertical: 2 },
  leafMonth: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.primaryText,
    textAlign: 'center',
    letterSpacing: 0.6,
  },
  leafDay: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    paddingVertical: 3,
    fontVariant: ['tabular-nums'],
  },
  name: { fontSize: 15, color: colors.text, fontWeight: '600' },
  when: { fontSize: 13, color: colors.muted },
  whenSoon: { color: colors.primary, fontWeight: '600' },
  amount: { fontSize: 15, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
});
